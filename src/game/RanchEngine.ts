import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RanchAudio } from './audio';
import {
  ANIMAL_CATALOG,
  spawnBoughtOrBredAnimal,
  spawnStarterAnimals,
  type LiveAnimalInstance,
} from './livestock';
import {
  CROP_CATALOG,
  buildFarmingPlots,
  syncCropPlotVisual,
  type LiveCropPlot,
} from './farming';
import {
  MARKET_DEMAND_POOL,
  STRUCTURE_CATALOG,
  UPGRADE_CATALOG,
  applyBuildingUpgradeVisual,
  buildBlueprintBench,
  spawnConstructedStructure,
} from './construction';
import {
  VEHICLE_CATALOG,
  spawnStarterVehicles,
  spawnVehicle,
  type LiveVehicleInstance,
} from './vehicles';
import {
  buildRealisticPlayerCharacter,
  buildRealisticWifeCharacter,
  type HorseRig,
  type PlayerRig,
  type WifeRig,
} from './characters';
import {
  buildFarmhouseInterior,
  INTERIOR_BOUNDS,
  INTERIOR_ORIGIN,
  type FarmhouseInteriorResult,
} from './farmhouseInterior';
import { buildRanchEnvironment } from './models';
import {
  buildFluffyClouds,
  buildInstancedNature,
  buildTerrain,
  groundHeightAt,
  PLAYABLE_RADIUS,
  walkableHeightAt,
  type CloudCluster,
} from './terrain';
import { createInitialMissions, detectRegionAt, WORLD_REGIONS } from './missions';
import {
  buildDialogueSession,
  createInitialWifeMemory,
  getRelationshipTier,
  getWifeRoutine,
  handleDialogueChoice,
  type WifeDialogueContext,
} from './wifeCompanion';
import { buildOpenWorldExpansion, type OpenWorldVisuals } from './worldExpansion';
import type {
  AnimalRecord,
  AnimalSpecies,
  BoxCollider,
  BuildingUpgradeId,
  CameraMode,
  ConstructableStructureId,
  CropPlotRecord,
  CropType,
  DialogueSession,
  HudSnapshot,
  InteractableTarget,
  InventoryState,
  MarketDemandBonus,
  MissionRecord,
  MobileInputState,
  VehicleKind,
  VehicleRecord,
  WeatherType,
  WifeMemoryState,
  WorldRegionId,
} from './types';

// Module-level zero-GC math helpers
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCam = new THREE.Vector3();
const _horseFollowVec = new THREE.Vector3();
const _skyDay = new THREE.Color('#64b8ff');
const _skyGolden = new THREE.Color('#f0b376');
const _skyDusk = new THREE.Color('#3e5482');
const _skyRain = new THREE.Color('#6d87a3');
const _fogDay = new THREE.Color('#b0e0ff');
const _fogRain = new THREE.Color('#8ea5bd');
const _fogTmp = new THREE.Color();

export interface RanchEngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onInteractMessage: (target: InteractableTarget) => void;
  onOpenMarketTab?: (tab: 'livestock' | 'farming' | 'vehicles' | 'construction') => void;
  onOpenMissions?: () => void;
  onWebglError?: (err: string) => void;
}

export class RanchEngine {
  private container: HTMLElement;
  private callbacks: RanchEngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private pmremTex: THREE.Texture | null = null;
  private isSoftwareGl = false;
  private maxAnisotropy = 1;

  private playerRig!: PlayerRig;
  private wifeRig!: WifeRig;
  private horseRig!: HorseRig;
  private farmhouseDoorPivot!: THREE.Group;
  private interior!: FarmhouseInteriorResult;
  private colliders: BoxCollider[] = [];
  private interactables: InteractableTarget[] = [];
  private liveAnimals: LiveAnimalInstance[] = [];
  private cropPlots: LiveCropPlot[] = [];
  private liveVehicles: LiveVehicleInstance[] = [];
  private clouds: CloudCluster[] = [];
  private waterMesh: THREE.Mesh | null = null;
  private riverMesh: THREE.Mesh | null = null;
  private worldVisuals: OpenWorldVisuals | null = null;
  private disposables: Array<{ dispose: () => void }> = [];

  private audio = new RanchAudio();

  // Player physics & state
  private playerPos = new THREE.Vector3(0, 0, 6);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI;
  private isGrounded = true;
  private walkCycle = 0;
  private interactAnimTimer = 0;
  private blinkTimer = 3.2;

  // Farmhouse Interior & Wife Companion state
  private isIndoors = false;
  private doorSwingTimer = 0;
  private wifePos = new THREE.Vector3(INTERIOR_ORIGIN.x + 4.35, 0, INTERIOR_ORIGIN.z - 3.15);
  private wifeYaw = Math.PI;
  private wifeWalkCycle = 0;
  private wifeBlinkTimer = 2.6;
  private wifeWaveTimer = 0;
  private wifeMemory: WifeMemoryState = createInitialWifeMemory();
  private activeDialogue: DialogueSession | null = null;
  private autoSaveAccum = 0;
  private coupleAction: 'none' | 'dancing' | 'kissing' = 'none';
  private coupleActionTimer = 0;

  private health = 100;
  private stamina = 100;
  private maxStamina = 100;
  private money = 500;
  private dayCount = 1;
  private timeOfDayHours = 9.25;

  // Stage 4 Livestock & Farming state
  private selectedSeed: CropType = 'wheat';
  private inventory: InventoryState = {
    milk: 1,
    eggs: 2,
    wool: 0,
    wheat: 1,
    corn: 0,
    grass: 3,
    vegetables: 0,
  };

  // Horse Riding, Care & Follow state (Stage 3)
  private horsePos = new THREE.Vector3(-15.5, 0, 19.5);
  private horseVel = new THREE.Vector3();
  private horseYaw = 0.7;
  private horseGrounded = true;
  private horseGaitCycle = 0;
  private horseMounted = false;
  private horseFollowing = false;
  private horseHealth = 100;
  private horseStamina = 100;
  private horseMaxStamina = 100;
  private horseHunger = 88;
  private horseThirst = 86;
  private horseSpeedKmh = 0;

  // Stage 5 Vehicles state
  private activeVehicleId: string | null = null;

  // Stage 6 Construction, Building Upgrades & Economy state
  private upgrades: Record<BuildingUpgradeId, number> = {
    farmhouse: 1,
    barn: 1,
    stable: 1,
  };
  private builtStructures: Record<ConstructableStructureId, boolean> = {
    animal_shelter: false,
    deluxe_coop: false,
    storage_shed: false,
    water_tank: false,
    pasture_fence: false,
    expanded_fields: false,
  };
  private marketBonus: MarketDemandBonus = MARKET_DEMAND_POOL[0];
  private autoWaterAccum = 0;

  // Stage 7 Missions, Weather & Open-World state
  private weather: WeatherType = 'sunny';
  private weatherTimer = 95;
  private rainWaterAccum = 0;
  private currentRegion: WorldRegionId = 'ranch';
  private currentRegionLabel = "Grandpa's Ranch";
  private discoveredRegions = new Set<WorldRegionId>(['ranch']);
  private missions: MissionRecord[] = createInitialMissions();
  private choresProduceDone = 0;
  private choresWaterDone = 0;
  private totalSalesEarned = 0;

  // Camera state
  private cameraMode: CameraMode = 'third-person';
  private camYaw = Math.PI;
  private camPitch = 0.28;
  private camDistance = 6.2;

  // Input state
  private keys: Record<string, boolean> = {};
  private mobileInput: MobileInputState = { moveX: 0, moveY: 0, sprint: false };
  private isDraggingMouse = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private pointerLocked = false;
  private nearbyTarget: InteractableTarget | null = null;
  private nearbyDynamicKind:
    | { type: 'animal'; animalId: string }
    | { type: 'plot'; plotId: string }
    | { type: 'vehicle'; vehicleId: string }
    | null = null;

  // Loop state
  private disposed = false;
  private frameId = 0;
  private lastTimeMs = 0;
  private hudEmitAccum = 0;

  constructor(container: HTMLElement, callbacks: RanchEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.init();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private init(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebglError?.('WebGL rendering context could not be initialized.');
      return;
    }

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#64b8ff');
    this.scene.fog = new THREE.FogExp2('#b0e0ff', 0.0054);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.pmremTex = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.pmremTex;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.12, 340);

    this.hemiLight = new THREE.HemisphereLight('#bfe6ff', '#5d9144', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6de', 1.72);
    this.sunLight.position.set(34, 48, 28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.maxAnisotropy = maxAniso;
    const { waterMesh, riverMesh } = buildTerrain(this.scene, maxAniso, this.disposables);
    this.waterMesh = waterMesh;
    this.riverMesh = riverMesh;
    this.clouds = buildFluffyClouds(this.scene, this.disposables);
    buildInstancedNature(this.scene, this.disposables);

    const env = buildRanchEnvironment(this.scene, maxAniso, this.disposables);
    this.colliders = env.colliders;
    this.interactables = env.interactables;
    this.horseRig = env.horseRig;
    this.farmhouseDoorPivot = env.farmhouseDoorPivot;
    this.horsePos.copy(this.horseRig.root.position);
    this.horseYaw = this.horseRig.visual.rotation.y;

    this.interior = buildFarmhouseInterior(this.scene, maxAniso, this.disposables);
    this.wifeRig = buildRealisticWifeCharacter(maxAniso, this.disposables);
    this.wifeRig.root.position.copy(this.wifePos);
    this.wifeRig.visual.rotation.y = this.wifeYaw;
    this.wifeRig.root.visible = false;
    this.scene.add(this.wifeRig.root);

    buildBlueprintBench(
      this.scene,
      maxAniso,
      this.disposables,
      this.colliders,
      this.interactables
    );

    this.worldVisuals = buildOpenWorldExpansion(
      this.scene,
      maxAniso,
      this.disposables,
      this.colliders,
      this.interactables
    );

    this.liveAnimals = spawnStarterAnimals(this.scene, this.disposables);
    this.cropPlots = buildFarmingPlots(this.scene, this.disposables);
    this.liveVehicles = spawnStarterVehicles(this.scene, this.disposables);

    this.playerRig = buildRealisticPlayerCharacter(maxAniso, this.disposables);
    this.playerPos.y = groundHeightAt(this.playerPos.x, this.playerPos.z);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.visual.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);

    this.loadSavedGame();

    this.camYaw = Math.PI;
    this.updateCamera(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTimeMs = performance.now();
    this.emitHud();
    this.tick();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebglError?.('3D WebGL context was interrupted. Reload or reset the viewport.');
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
    this.keys[e.code] = true;
    this.audio.unlock();

    if (e.code === 'Space') {
      this.triggerJump();
    } else if (e.code === 'KeyV') {
      this.toggleCameraMode();
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    } else if (e.code === 'KeyT') {
      this.toggleTrailerHitch();
    } else if (e.code === 'KeyF') {
      this.toggleHorseFollow();
    } else if (e.code === 'KeyG') {
      this.feedHorse();
    } else if (e.code === 'KeyR') {
      if (this.activeVehicleId) {
        this.refuelActiveVehicle();
      } else {
        this.waterHorse();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer?.domElement;
    this.emitHud();
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    this.audio.unlock();
    this.isDraggingMouse = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.pointerLocked) {
      this.rotateCamera(-e.movementX * 0.0026, -e.movementY * 0.0022);
    } else if (this.isDraggingMouse) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.rotateCamera(-dx * 0.0045, -dy * 0.0038);
    }
  };

  private onMouseUp = (): void => {
    this.isDraggingMouse = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.cameraMode === 'third-person') {
      this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.004, 3.2, 12.5);
    }
  };

  public requestPointerLock(): void {
    const canvas = this.renderer?.domElement;
    if (canvas && !this.pointerLocked) {
      canvas.requestPointerLock?.();
    }
  }

  public rotateCamera(deltaYaw: number, deltaPitch: number): void {
    this.camYaw += deltaYaw;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + deltaPitch, -0.45, 1.05);
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'third-person' ? 'first-person' : 'third-person';
    if (this.playerRig) {
      this.playerRig.headGroup.visible = this.cameraMode === 'third-person';
      this.playerRig.visual.visible = this.cameraMode === 'third-person';
    }
    this.emitHud();
  }

  public setMobileInput(input: Partial<MobileInputState>): void {
    Object.assign(this.mobileInput, input);
  }

  public setAudioEnabled(enabled: boolean): void {
    this.audio.setEnabled(enabled);
  }

  public setTimeOfDay(hours: number): void {
    this.timeOfDayHours = ((hours % 24) + 24) % 24;
    this.emitHud();
  }

  public triggerJump(): void {
    if (this.activeDialogue) return;
    this.audio.unlock();
    if (this.horseMounted) {
      if (this.horseGrounded && this.horseStamina >= 10) {
        this.horseVel.y = 8.9;
        this.horseGrounded = false;
        this.horseStamina = Math.max(0, this.horseStamina - 10);
        this.audio.playJump();
      }
      return;
    }

    if (this.isGrounded) {
      this.playerVel.y = 7.4;
      this.isGrounded = false;
      this.audio.playJump();
    }
  }

  public setSelectedSeed(seed: CropType): void {
    this.selectedSeed = seed;
    this.emitHud();
  }

  public buyAnimal(species: AnimalSpecies): boolean {
    this.audio.unlock();
    const cat = ANIMAL_CATALOG[species];
    if (this.money < cat.buyPrice) {
      this.callbacks.onInteractMessage({
        id: 'shop_nofunds',
        title: 'Not Enough Coins',
        subtitle: `Need $${cat.buyPrice}`,
        description: `You need $${cat.buyPrice} to buy a ${cat.label}. Harvest crops or sell produce at the barn.`,
        soundType: 'wood',
        position: this.playerPos,
        radius: 2,
        actionLabel: 'OK',
      });
      return false;
    }

    this.money -= cat.buyPrice;
    const countOfSpecies = this.liveAnimals.filter((a) => a.record.species === species).length + 1;
    const name = `${cat.label.split(' ').pop()} #${countOfSpecies}`;
    const spawned = spawnBoughtOrBredAnimal(this.scene, species, name, false, this.disposables);
    this.liveAnimals.push(spawned);
    this.audio.playInteractSound(cat.soundType);
    this.callbacks.onInteractMessage({
      id: `bought_${spawned.record.id}`,
      title: `Purchased ${name}`,
      subtitle: `${cat.label} · -$${cat.buyPrice}`,
      description: `${name} has joined your pasture! Feed and care for them to collect ${cat.produceLabel}.`,
      soundType: cat.soundType,
      position: spawned.group.position,
      radius: 3,
      actionLabel: 'Greet',
    });
    this.emitHud();
    return true;
  }

  public getAnimalSellMultiplier(): number {
    return (
      1 +
      (this.upgrades.barn >= 3 ? 0.15 : 0) +
      (this.builtStructures.pasture_fence ? 0.1 : 0)
    );
  }

  public getSellPriceMultiplier(key: keyof InventoryState): number {
    const granaryMult = this.builtStructures.storage_shed ? 1.2 : 1.0;
    const demandMult = this.marketBonus.itemKey === key ? this.marketBonus.multiplier : 1.0;
    return granaryMult * demandMult;
  }

  public sellAnimal(animalId: string): boolean {
    this.audio.unlock();
    const idx = this.liveAnimals.findIndex((a) => a.record.id === animalId);
    if (idx === -1) return false;
    const inst = this.liveAnimals[idx];
    const price = Math.round(inst.record.sellPrice * this.getAnimalSellMultiplier());
    this.money += price;
    this.scene.remove(inst.group);
    this.liveAnimals.splice(idx, 1);
    this.audio.playInteractSound('coin');
    this.callbacks.onInteractMessage({
      id: `sold_${animalId}`,
      title: `Sold ${inst.record.name}`,
      subtitle: `+$${price}`,
      description: `${inst.record.name} was sold to the county livestock market for $${price}.`,
      soundType: 'coin',
      position: this.playerPos,
      radius: 2,
      actionLabel: 'OK',
    });
    this.emitHud();
    return true;
  }

  public feedAnimal(animalId: string): boolean {
    this.audio.unlock();
    const inst = this.liveAnimals.find((a) => a.record.id === animalId);
    if (!inst) return false;

    if (this.inventory.grass > 0) {
      this.inventory.grass -= 1;
    } else if (this.inventory.corn > 0) {
      this.inventory.corn -= 1;
    } else if (this.money >= 5) {
      this.money -= 5;
    } else {
      this.callbacks.onInteractMessage({
        id: 'feed_empty',
        title: 'No Feed Available',
        subtitle: 'Grow Grass or Earn $5',
        description: 'Plant Pasture Grass in your fields or earn $5 to buy feed.',
        soundType: 'wood',
        position: inst.group.position,
        radius: 2,
        actionLabel: 'OK',
      });
      return false;
    }

    inst.record.fed = true;
    inst.record.produceProgress = Math.min(100, inst.record.produceProgress + 25);
    if (!inst.record.isBaby && inst.record.produceType && inst.record.produceProgress >= 100) {
      inst.record.produceReady = true;
    }
    const cat = ANIMAL_CATALOG[inst.record.species];
    this.audio.playInteractSound(cat.soundType);
    this.callbacks.onInteractMessage({
      id: `fed_${animalId}`,
      title: `Fed ${inst.record.name}`,
      subtitle: cat.label,
      description: `${inst.record.name} happily eats fresh pasture feed.`,
      soundType: cat.soundType,
      position: inst.group.position,
      radius: 2.8,
      actionLabel: 'OK',
    });
    this.emitHud();
    return true;
  }

  public feedAllAnimals(): number {
    this.audio.unlock();
    let fedCount = 0;
    for (const inst of this.liveAnimals) {
      if (!inst.record.fed) {
        if (this.inventory.grass > 0) {
          this.inventory.grass -= 1;
          inst.record.fed = true;
          fedCount++;
        } else if (this.money >= 5) {
          this.money -= 5;
          inst.record.fed = true;
          fedCount++;
        }
      }
    }
    if (fedCount > 0) {
      this.audio.playInteractSound('cow');
      this.callbacks.onInteractMessage({
        id: 'fed_all',
        title: `Fed ${fedCount} Animal${fedCount > 1 ? 's' : ''}`,
        subtitle: 'Pasture Care',
        description: 'All hungry ranch animals have been fed and are producing.',
        soundType: 'cow',
        position: this.playerPos,
        radius: 2,
        actionLabel: 'OK',
      });
      this.emitHud();
    }
    return fedCount;
  }

  public collectAnimalProduce(animalId: string): boolean {
    this.audio.unlock();
    const inst = this.liveAnimals.find((a) => a.record.id === animalId);
    if (!inst || !inst.record.produceReady || !inst.record.produceType) return false;

    const pType = inst.record.produceType;
    this.inventory[pType] += 1;
    this.choresProduceDone += 1;
    inst.record.produceReady = false;
    inst.record.produceProgress = 0;
    inst.record.fed = false;

    const cat = ANIMAL_CATALOG[inst.record.species];
    this.audio.playInteractSound(cat.soundType);
    const verb = pType === 'milk' ? 'Milked' : pType === 'wool' ? 'Sheared Wool from' : 'Collected Eggs from';
    this.callbacks.onInteractMessage({
      id: `collect_${animalId}`,
      title: `${verb} ${inst.record.name}`,
      subtitle: `+1 ${pType.toUpperCase()}`,
      description: `Stored fresh ${pType} in your barn inventory. Sell it in the Barn Market!`,
      soundType: cat.soundType,
      position: inst.group.position,
      radius: 2.8,
      actionLabel: 'OK',
    });
    this.emitHud();
    return true;
  }

  public breedAnimalSpecies(species: AnimalSpecies): boolean {
    this.audio.unlock();
    const adults = this.liveAnimals.filter(
      (a) => a.record.species === species && !a.record.isBaby
    );
    if (adults.length < 2) {
      return false;
    }
    const breedFee = 25;
    if (this.money < breedFee) {
      return false;
    }
    this.money -= breedFee;
    const cat = ANIMAL_CATALOG[species];
    const babyCount = this.liveAnimals.filter((a) => a.record.species === species && a.record.isBaby).length + 1;
    const babyName = `Baby ${cat.label.split(' ').pop()} ${babyCount}`;
    const baby = spawnBoughtOrBredAnimal(this.scene, species, babyName, true, this.disposables);
    this.liveAnimals.push(baby);
    this.audio.playInteractSound(cat.soundType);
    this.callbacks.onInteractMessage({
      id: `bred_${baby.record.id}`,
      title: `New ${babyName} Born!`,
      subtitle: `${cat.label} Breeding · -$${breedFee}`,
      description: `${babyName} is now playing in the ${cat.label.toLowerCase()} pen!`,
      soundType: cat.soundType,
      position: baby.group.position,
      radius: 2.8,
      actionLabel: 'Greet',
    });
    this.emitHud();
    return true;
  }

  public sellInventoryItem(key: keyof InventoryState, qty?: number): boolean {
    this.audio.unlock();
    const owned = this.inventory[key];
    if (owned <= 0) return false;
    const count = qty ? Math.min(owned, qty) : owned;
    const baseUnitPrice =
      key === 'milk'
        ? 26
        : key === 'eggs'
        ? 14
        : key === 'wool'
        ? 34
        : CROP_CATALOG[key].sellPrice;
    const unitPrice = Math.round(baseUnitPrice * this.getSellPriceMultiplier(key));
    const earned = count * unitPrice;
    this.inventory[key] -= count;
    this.money += earned;
    this.totalSalesEarned += earned;
    this.audio.playInteractSound('coin');
    this.emitHud();
    return true;
  }

  public sellAllProduce(): number {
    this.audio.unlock();
    const prices: Record<keyof InventoryState, number> = {
      milk: 26,
      eggs: 14,
      wool: 34,
      wheat: CROP_CATALOG.wheat.sellPrice,
      corn: CROP_CATALOG.corn.sellPrice,
      grass: CROP_CATALOG.grass.sellPrice,
      vegetables: CROP_CATALOG.vegetables.sellPrice,
    };
    let total = 0;
    (Object.keys(prices) as Array<keyof InventoryState>).forEach((k) => {
      if (this.inventory[k] > 0) {
        const unit = Math.round(prices[k] * this.getSellPriceMultiplier(k));
        total += this.inventory[k] * unit;
        this.inventory[k] = 0;
      }
    });
    if (total > 0) {
      this.money += total;
      this.totalSalesEarned += total;
      this.audio.playInteractSound('coin');
      this.callbacks.onInteractMessage({
        id: 'sold_all_produce',
        title: `Sold Barn Stock for +$${total}`,
        subtitle: this.builtStructures.storage_shed ? 'Granary +20% Applied' : 'Ranch Economy',
        description: 'All harvested crops, milk, eggs, and wool were sold to the countryside market.',
        soundType: 'coin',
        position: this.playerPos,
        radius: 2,
        actionLabel: 'OK',
      });
      this.emitHud();
    }
    return total;
  }

  public upgradeBuilding(id: BuildingUpgradeId): boolean {
    this.audio.unlock();
    const currentLv = this.upgrades[id];
    const info = UPGRADE_CATALOG[id];
    if (currentLv >= info.maxLevel) return false;
    const cost = currentLv === 1 ? info.lv2Cost : info.lv3Cost;

    if (this.money < cost) {
      this.callbacks.onInteractMessage({
        id: `upg_nofunds_${id}`,
        title: 'Not Enough Coins',
        subtitle: `Need $${cost}`,
        description: `Upgrading ${info.label} to Level ${currentLv + 1} costs $${cost}.`,
        soundType: 'wood',
        position: this.playerPos,
        radius: 2,
        actionLabel: 'OK',
      });
      return false;
    }

    const nextLv = currentLv + 1;
    this.money -= cost;
    this.upgrades[id] = nextLv;
    applyBuildingUpgradeVisual(this.scene, id, nextLv, this.maxAnisotropy, this.disposables);

    if (id === 'farmhouse') {
      this.maxStamina = nextLv === 2 ? 125 : 150;
      this.stamina = this.maxStamina;
    } else if (id === 'stable') {
      this.horseMaxStamina = nextLv === 2 ? 125 : 150;
      this.horseStamina = this.horseMaxStamina;
    }

    this.audio.playInteractSound('wood');
    this.callbacks.onInteractMessage({
      id: `upg_done_${id}_${nextLv}`,
      title: `${info.label} Upgraded to Lv ${nextLv}!`,
      subtitle: `-$${cost}`,
      description: nextLv === 2 ? info.lv2Summary : info.lv3Summary,
      soundType: 'wood',
      position: this.playerPos,
      radius: 2,
      actionLabel: 'OK',
    });
    this.emitHud();
    return true;
  }

  public buildStructure(id: ConstructableStructureId): boolean {
    this.audio.unlock();
    if (this.builtStructures[id]) return false;
    const info = STRUCTURE_CATALOG[id];
    if (this.money < info.cost) {
      this.callbacks.onInteractMessage({
        id: `bld_nofunds_${id}`,
        title: 'Not Enough Coins',
        subtitle: `Need $${info.cost}`,
        description: `Building ${info.label} costs $${info.cost}. Sell crops or animal produce at the market.`,
        soundType: 'wood',
        position: this.playerPos,
        radius: 2,
        actionLabel: 'OK',
      });
      return false;
    }

    this.money -= info.cost;
    this.builtStructures[id] = true;

    const result = spawnConstructedStructure(
      this.scene,
      id,
      this.maxAnisotropy,
      this.disposables,
      this.colliders,
      this.interactables
    );

    if (result.newPlots && result.newPlots.length > 0) {
      this.cropPlots.push(...result.newPlots);
    }

    if (id === 'deluxe_coop') {
      const bonusHen = spawnBoughtOrBredAnimal(
        this.scene,
        'chicken',
        `Hen #${this.liveAnimals.filter((a) => a.record.species === 'chicken').length + 1}`,
        false,
        this.disposables
      );
      this.liveAnimals.push(bonusHen);
    }

    this.audio.playInteractSound('wood');
    this.callbacks.onInteractMessage({
      id: `built_${id}`,
      title: `Built ${info.label}!`,
      subtitle: `${info.effectSummary} · -$${info.cost}`,
      description: info.description,
      soundType: 'wood',
      position: this.playerPos,
      radius: 2,
      actionLabel: 'OK',
    });
    this.emitHud();
    return true;
  }

  public restAtFarmhouse(): void {
    this.audio.unlock();
    this.dayCount += 1;
    this.timeOfDayHours = 8.0;
    this.health = 100;
    this.stamina = this.maxStamina;
    this.horseHealth = 100;
    this.horseStamina = this.horseMaxStamina;
    if (this.upgrades.farmhouse >= 2) {
      this.horseHunger = Math.min(100, this.horseHunger + 25);
      this.horseThirst = Math.min(100, this.horseThirst + 25);
    }
    this.wifeMemory.greetedToday = false;
    this.wifeMemory.fedMealToday = false;
    this.marketBonus = MARKET_DEMAND_POOL[this.dayCount % MARKET_DEMAND_POOL.length];
    this.audio.playInteractSound('coin');
    this.callbacks.onInteractMessage({
      id: `rest_day_${this.dayCount}`,
      title: `Good Morning · Day ${this.dayCount}`,
      subtitle: `Market Boom: ${this.marketBonus.label} (+35%)`,
      description: 'Rested at Grandpa’s Farmhouse! Health & stamina restored and daily market prices refreshed.',
      soundType: 'coin',
      position: this.playerPos,
      radius: 2,
      actionLabel: 'OK',
    });
    this.saveGame(false);
    this.emitHud();
  }

  public waterAllPlots(): number {
    this.audio.unlock();
    let count = 0;
    for (const plot of this.cropPlots) {
      if (plot.record.crop && plot.record.stage !== 'empty' && plot.record.stage !== 'ready' && !plot.record.watered) {
        plot.record.watered = true;
        plot.record.progress = Math.min(100, plot.record.progress + 25);
        syncCropPlotVisual(plot);
        count++;
      }
    }
    if (count > 0) {
      this.choresWaterDone += count;
      this.audio.playInteractSound('crop');
      this.emitHud();
    }
    return count;
  }

  public setWeather(nextWeather: WeatherType): void {
    this.weather = nextWeather;
    this.weatherTimer = 95;
    if (this.worldVisuals) {
      this.worldVisuals.rainPoints.visible = nextWeather === 'rain';
    }
    const label =
      nextWeather === 'rain' ? 'Country Rain' : nextWeather === 'breezy' ? 'Breezy Skies' : 'Clear Sunshine';
    this.callbacks.onInteractMessage({
      id: `weather_${nextWeather}`,
      title: `Weather: ${label}`,
      subtitle: nextWeather === 'rain' ? 'Crops Naturally Watered' : 'Open-World Forecast',
      description:
        nextWeather === 'rain'
          ? 'Gentle countryside rain waters outdoor crop fields automatically.'
          : 'Clear skies across the ranch and Willowbrook valley.',
      soundType: 'wood',
      position: this.playerPos,
      radius: 2,
      actionLabel: 'OK',
    });
    this.emitHud();
  }

  public claimMissionReward(missionId: string): boolean {
    this.audio.unlock();
    const m = this.missions.find((item) => item.id === missionId);
    if (!m || !m.completed || m.claimed) return false;
    m.claimed = true;
    this.money += m.rewardMoney;
    if (m.rewardGrass) {
      this.inventory.grass += m.rewardGrass;
    }
    this.audio.playInteractSound('coin');
    this.callbacks.onInteractMessage({
      id: `mission_claim_${missionId}`,
      title: `Mission Complete: +$${m.rewardMoney}`,
      subtitle: m.title,
      description: m.rewardGrass
        ? `Claimed $${m.rewardMoney} and +${m.rewardGrass} Pasture Grass!`
        : `Claimed $${m.rewardMoney} reward from ${m.giver}.`,
      soundType: 'coin',
      position: this.playerPos,
      radius: 2,
      actionLabel: 'OK',
    });
    this.emitHud();
    return true;
  }

  public fastTravelTo(region: 'ranch' | 'willowbrook' | 'windmill' | 'pinecrest'): void {
    if (this.isIndoors) {
      this.exitFarmhouse();
    }
    if (this.activeVehicleId) {
      this.exitVehicle();
    }
    const coords: Record<typeof region, { x: number; z: number; label: string }> = {
      ranch: { x: 0, z: 6, label: "Grandpa's Ranch" },
      willowbrook: { x: 2, z: 85, label: 'Willowbrook Village' },
      windmill: { x: -48, z: -76, label: 'Old Windmill Hill' },
      pinecrest: { x: 78, z: -30, label: 'Pinecrest Lookout' },
    };
    const dest = coords[region];
    const y = Math.max(-0.28, walkableHeightAt(dest.x, dest.z));
    if (this.horseMounted) {
      this.horsePos.set(dest.x, y, dest.z);
      this.horseVel.set(0, 0, 0);
      this.horseRig.root.position.copy(this.horsePos);
      this.playerPos.copy(this.horsePos);
    } else {
      this.playerPos.set(dest.x, y, dest.z);
      this.playerVel.set(0, 0, 0);
      this.playerRig.root.position.copy(this.playerPos);
    }
    this.updateCamera(1);
    this.callbacks.onInteractMessage({
      id: `travel_${region}`,
      title: `Arrived at ${dest.label}`,
      subtitle: 'Countryside Trail',
      description: 'Welcome! Explore nearby landmarks, market stalls, or noticeboards.',
      soundType: 'wood',
      position: this.playerPos,
      radius: 2,
      actionLabel: 'OK',
    });
    this.emitHud();
  }

  private handlePlotInteraction(plotId: string): void {
    const plot = this.cropPlots.find((p) => p.record.id === plotId);
    if (!plot) return;

    if (plot.record.stage === 'empty') {
      const seed = CROP_CATALOG[this.selectedSeed];
      if (this.money < seed.seedCost) {
        this.callbacks.onInteractMessage({
          id: 'plot_nofunds',
          title: 'Need Coins for Seeds',
          subtitle: `${seed.label} costs $${seed.seedCost}`,
          description: 'Sell existing produce in the Barn Market to afford more seeds.',
          soundType: 'wood',
          position: plot.worldPos,
          radius: 2.6,
          actionLabel: 'OK',
        });
        return;
      }
      this.money -= seed.seedCost;
      plot.record.crop = seed.type;
      plot.record.stage = 'planted';
      plot.record.watered = false;
      plot.record.progress = 8;
      syncCropPlotVisual(plot);
      this.audio.playInteractSound('crop');
      this.callbacks.onInteractMessage({
        id: `planted_${plot.record.id}`,
        title: `Planted ${seed.label}`,
        subtitle: `Plot #${plot.record.index + 1} · -$${seed.seedCost}`,
        description: `Seeds sown! Press E again to water this plot so ${seed.label.toLowerCase()} grows twice as fast.`,
        soundType: 'crop',
        position: plot.worldPos,
        radius: 2.6,
        actionLabel: 'Water',
      });
      this.emitHud();
      return;
    }

    if (plot.record.stage === 'ready' && plot.record.crop) {
      const cropType = plot.record.crop;
      const cropInfo = CROP_CATALOG[cropType];
      this.inventory[cropType] += 2;
      plot.record.crop = null;
      plot.record.stage = 'empty';
      plot.record.watered = false;
      plot.record.progress = 0;
      syncCropPlotVisual(plot);
      this.audio.playInteractSound('crop');
      this.callbacks.onInteractMessage({
        id: `harvested_${plot.record.id}`,
        title: `Harvested +2 ${cropInfo.label}`,
        subtitle: 'Added to Barn Inventory',
        description: `Fresh ${cropInfo.label.toLowerCase()} stored! Sell crops in the Barn Market or feed pasture grass to livestock.`,
        soundType: 'crop',
        position: plot.worldPos,
        radius: 2.6,
        actionLabel: 'Plant',
      });
      this.emitHud();
      return;
    }

    if (!plot.record.watered && plot.record.crop) {
      plot.record.watered = true;
      this.choresWaterDone += 1;
      plot.record.progress = Math.min(100, plot.record.progress + 30);
      if (plot.record.progress >= 100) {
        plot.record.stage = 'ready';
      } else if (plot.record.progress >= 42) {
        plot.record.stage = 'growing';
      }
      syncCropPlotVisual(plot);
      this.audio.playInteractSound('crop');
      this.callbacks.onInteractMessage({
        id: `watered_${plot.record.id}`,
        title: `Watered ${CROP_CATALOG[plot.record.crop].label}`,
        subtitle: `${Math.round(plot.record.progress)}% Grown`,
        description: 'Rich moist soil accelerates crop growth.',
        soundType: 'crop',
        position: plot.worldPos,
        radius: 2.6,
        actionLabel: 'Check',
      });
      this.emitHud();
    }
  }

  public buyVehicle(kind: VehicleKind): boolean {
    this.audio.unlock();
    const cat = VEHICLE_CATALOG[kind];
    if (this.money < cat.buyPrice) {
      this.callbacks.onInteractMessage({
        id: 'veh_nofunds',
        title: 'Not Enough Coins',
        subtitle: `Need $${cat.buyPrice}`,
        description: `${cat.label} costs $${cat.buyPrice}. Sell crops or animal produce at the Barn Market!`,
        soundType: 'wood',
        position: this.playerPos,
        radius: 2,
        actionLabel: 'OK',
      });
      return false;
    }

    this.money -= cat.buyPrice;
    const sameCount = this.liveVehicles.filter((v) => v.record.kind === kind).length;
    const name = sameCount > 0 ? `${cat.label} #${sameCount + 1}` : cat.label;
    const spawned = spawnVehicle(this.scene, kind, name, this.disposables, false, sameCount);
    this.liveVehicles.push(spawned);
    this.audio.playInteractSound('truck');
    this.callbacks.onInteractMessage({
      id: `bought_veh_${spawned.record.id}`,
      title: `Delivered ${name}`,
      subtitle: `Stage 5 Equipment · -$${cat.buyPrice}`,
      description: `${name} is parked in the ranch yard! Walk up to it and press E${kind === 'trailer' ? ' (or drive Pickup/Tractor close and press T to hitch)' : ' to drive'}.`,
      soundType: 'truck',
      position: spawned.root.position,
      radius: 3.5,
      actionLabel: kind === 'trailer' ? 'Inspect' : 'Drive',
    });
    this.emitHud();
    return true;
  }

  public recallVehicle(vehicleId: string): void {
    const v = this.liveVehicles.find((item) => item.record.id === vehicleId);
    if (!v || this.activeVehicleId === vehicleId) return;
    const cat = VEHICLE_CATALOG[v.record.kind];
    const x = cat.defaultSpawn.x;
    const z = cat.defaultSpawn.z;
    v.root.position.set(x, groundHeightAt(x, z), z);
    v.root.rotation.y = cat.defaultSpawn.yaw;
    v.speedMs = 0;
    this.emitHud();
  }

  public refuelActiveVehicle(): boolean {
    this.audio.unlock();
    if (!this.activeVehicleId) return false;
    const v = this.liveVehicles.find((item) => item.record.id === this.activeVehicleId);
    if (!v) return false;
    if (v.record.fuel >= 96) return false;
    if (this.money < 15) {
      this.callbacks.onInteractMessage({
        id: 'fuel_nofunds',
        title: 'Need $15 for Fuel',
        subtitle: 'Low Coins',
        description: 'Sell harvested crops or produce to afford a $15 ranch fuel refill.',
        soundType: 'wood',
        position: v.root.position,
        radius: 2,
        actionLabel: 'OK',
      });
      return false;
    }
    this.money -= 15;
    v.record.fuel = 100;
    this.audio.playInteractSound('truck');
    this.callbacks.onInteractMessage({
      id: 'veh_refueled',
      title: `Refueled ${v.record.name}`,
      subtitle: '100% Fuel · -$15',
      description: 'Fuel tank topped off for hauling and fieldwork across the countryside.',
      soundType: 'truck',
      position: v.root.position,
      radius: 2,
      actionLabel: 'OK',
    });
    this.emitHud();
    return true;
  }

  public toggleTrailerHitch(): boolean {
    this.audio.unlock();
    if (!this.activeVehicleId) return false;
    const v = this.liveVehicles.find((item) => item.record.id === this.activeVehicleId);
    if (!v || !VEHICLE_CATALOG[v.record.kind].canTow) return false;

    if (v.record.attachedTrailerId) {
      const tr = this.liveVehicles.find((t) => t.record.id === v.record.attachedTrailerId);
      if (tr) {
        tr.record.attachedToId = null;
      }
      v.record.attachedTrailerId = null;
      this.audio.playInteractSound('wood');
      this.callbacks.onInteractMessage({
        id: 'trailer_detached',
        title: 'Detached Utility Trailer',
        subtitle: v.record.name,
        description: 'Trailer unhitched and parked safely.',
        soundType: 'wood',
        position: v.root.position,
        radius: 2,
        actionLabel: 'OK',
      });
      this.emitHud();
      return true;
    }

    // Find closest unattached trailer within 6.5m
    const hitchWorldX = v.root.position.x - Math.sin(v.root.rotation.y) * v.hitchBackOffset;
    const hitchWorldZ = v.root.position.z - Math.cos(v.root.rotation.y) * v.hitchBackOffset;

    let nearestTrailer: LiveVehicleInstance | null = null;
    let bestDist = 6.5;
    for (const candidate of this.liveVehicles) {
      if (candidate.record.kind !== 'trailer' || candidate.record.attachedToId) continue;
      const d = Math.hypot(candidate.root.position.x - hitchWorldX, candidate.root.position.z - hitchWorldZ);
      if (d < bestDist) {
        bestDist = d;
        nearestTrailer = candidate;
      }
    }

    if (!nearestTrailer) {
      this.callbacks.onInteractMessage({
        id: 'trailer_none',
        title: 'No Trailer Nearby',
        subtitle: 'Back Closer or Buy One',
        description: 'Drive within 6m of an unhitched Utility Trailer (or buy one in Barn Market → Vehicles) and press T.',
        soundType: 'wood',
        position: v.root.position,
        radius: 2,
        actionLabel: 'OK',
      });
      return false;
    }

    v.record.attachedTrailerId = nearestTrailer.record.id;
    nearestTrailer.record.attachedToId = v.record.id;
    this.audio.playInteractSound('wood');
    this.callbacks.onInteractMessage({
      id: 'trailer_attached',
      title: `Hitched ${nearestTrailer.record.name}`,
      subtitle: `Towing with ${v.record.name}`,
      description: 'Trailer locked onto hitch! Press T anytime to detach.',
      soundType: 'wood',
      position: v.root.position,
      radius: 2,
      actionLabel: 'OK',
    });
    this.emitHud();
    return true;
  }

  public enterVehicle(vehicleId: string): void {
    if (this.activeVehicleId || this.horseMounted) return;
    const v = this.liveVehicles.find((item) => item.record.id === vehicleId);
    if (!v || !VEHICLE_CATALOG[v.record.kind].canDrive) return;

    this.activeVehicleId = v.record.id;
    this.playerRig.root.visible = false;
    this.audio.playInteractSound('truck');

    this.callbacks.onInteractMessage({
      id: `drive_${v.record.id}`,
      title: `Driving ${v.record.name}`,
      subtitle: VEHICLE_CATALOG[v.record.kind].canHarvest ? 'Harvester Header Active' : 'Stage 5 Vehicle Controls',
      description:
        v.record.kind === 'harvester'
          ? 'WASD / Joystick to steer, Shift to boost, drive over ripe crops to harvest automatically, E to exit.'
          : 'WASD / Joystick to drive & reverse, Shift to boost, T to hitch/detach trailer, R to refuel, E to exit.',
      soundType: 'truck',
      position: v.root.position,
      radius: 3.5,
      actionLabel: 'Exit Vehicle',
    });
    this.emitHud();
  }

  public exitVehicle(): void {
    if (!this.activeVehicleId) return;
    const v = this.liveVehicles.find((item) => item.record.id === this.activeVehicleId);
    this.activeVehicleId = null;
    this.playerRig.root.visible = true;

    if (v) {
      v.speedMs = 0;
      const yaw = v.root.rotation.y;
      const sideX = v.root.position.x + Math.cos(yaw) * 2.25;
      const sideZ = v.root.position.z - Math.sin(yaw) * 2.25;
      const resolved = this.resolveCollisions(sideX, sideZ, 0.42);
      this.playerPos.set(resolved.x, Math.max(-0.28, walkableHeightAt(resolved.x, resolved.z)), resolved.z);
      this.playerVel.set(0, 0, 0);
      this.playerYaw = yaw;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.visual.rotation.set(0, this.playerYaw, 0);
    }

    this.emitHud();
  }

  public enterFarmhouse(): void {
    if (this.isIndoors || this.horseMounted || this.activeVehicleId) return;
    this.audio.unlock();
    this.audio.playInteractSound('wood');
    this.doorSwingTimer = 1.25;
    this.isIndoors = true;
    this.interior.root.visible = true;
    this.wifeRig.root.visible = true;
    this.scene.fog = null;
    (this.scene.background as THREE.Color).set('#211812');

    this.playerPos.set(INTERIOR_ORIGIN.x, INTERIOR_ORIGIN.y, INTERIOR_ORIGIN.z + 3.45);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.22;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.visual.rotation.set(0, this.playerYaw, 0);
    this.updateCamera(1);

    if (!this.wifeMemory.greetedToday) {
      this.wifeWaveTimer = 2.6;
      this.callbacks.onInteractMessage({
        id: 'wife_welcome_home',
        title: `Welcome Home!`,
        subtitle: `Claire · ${this.wifeMemory.activityLabel}`,
        description: `Claire waves warmly from inside the farmhouse. Walk up and press E to chat or share a meal.`,
        soundType: 'coin',
        position: this.wifePos,
        radius: 3,
        actionLabel: 'Talk',
      });
    } else {
      this.callbacks.onInteractMessage({
        id: 'entered_farmhouse',
        title: "Inside Grandpa's Farmhouse",
        subtitle: 'Living Room · Kitchen · Bedroom',
        description: 'Talk with Claire, cook at the kitchen stove, sleep in the bed, or use the front door to exit.',
        soundType: 'wood',
        position: this.playerPos,
        radius: 2,
        actionLabel: 'OK',
      });
    }
    this.emitHud();
  }

  public exitFarmhouse(): void {
    if (!this.isIndoors) return;
    this.audio.unlock();
    this.audio.playInteractSound('wood');
    this.activeDialogue = null;
    this.isIndoors = false;
    this.doorSwingTimer = 1.25;
    this.interior.root.visible = false;
    this.wifeRig.root.visible = false;
    this.scene.fog = new THREE.FogExp2('#b0e0ff', 0.0054);

    const exitX = -15;
    const exitZ = -6.5;
    const exitY = Math.max(-0.28, walkableHeightAt(exitX, exitZ));
    this.playerPos.set(exitX, exitY, exitZ);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.camYaw = Math.PI;
    this.camPitch = 0.28;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.visual.rotation.set(0, this.playerYaw, 0);
    this.updateCamera(1);

    this.callbacks.onInteractMessage({
      id: 'exited_farmhouse',
      title: 'Back on the Ranch',
      subtitle: "Grandpa's Homestead",
      description: 'Fresh countryside air awaits! Animals, fields, and Chestnut are outside.',
      soundType: 'wood',
      position: this.playerPos,
      radius: 2,
      actionLabel: 'OK',
    });
    this.emitHud();
  }

  private getWifeDialogueContext(): WifeDialogueContext {
    return {
      timeOfDayHours: this.timeOfDayHours,
      dayCount: this.dayCount,
      weather: this.weather,
      animalCount: this.liveAnimals.length,
      cropsGrowingOrReady: this.cropPlots.filter((p) => p.record.crop !== null).length,
      inventory: { ...this.inventory },
      builtCount: Object.values(this.builtStructures).filter(Boolean).length,
    };
  }

  public openWifeDialogue(): void {
    if (!this.isIndoors) return;
    this.audio.unlock();
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.wifeMemory.conversationsCount += 1;
    this.activeDialogue = buildDialogueSession(this.wifeMemory, this.getWifeDialogueContext());
    this.wifeMemory.greetedToday = true;
    this.audio.playInteractSound('coin');
    this.emitHud();
  }

  public selectDialogueChoice(choiceId: string): void {
    if (!this.activeDialogue) return;
    this.audio.unlock();
    const outcome = handleDialogueChoice(choiceId, this.wifeMemory, this.getWifeDialogueContext());

    if (outcome.affectionDelta > 0) {
      this.wifeMemory.affection = Math.min(100, this.wifeMemory.affection + outcome.affectionDelta);
      this.wifeMemory.relationshipTier = getRelationshipTier(this.wifeMemory.affection);
    }
    if (outcome.topicTag && !this.wifeMemory.topicsDiscussed.includes(outcome.topicTag)) {
      this.wifeMemory.topicsDiscussed.push(outcome.topicTag);
    }
    if (outcome.moodNote) {
      this.wifeMemory.lastMoodNote = outcome.moodNote;
    }
    if (outcome.restoreMeal) {
      this.wifeMemory.fedMealToday = true;
      this.health = Math.min(100, this.health + 30);
      this.stamina = Math.min(this.maxStamina, this.stamina + 45);
      this.audio.playInteractSound('coin');
    }
    if (outcome.consumeGift && this.inventory[outcome.consumeGift] > 0) {
      this.inventory[outcome.consumeGift] -= 1;
      this.wifeMemory.giftsGiven += 1;
      this.audio.playInteractSound('coin');
    }
    if (choiceId === 'dance') {
      this.coupleAction = 'dancing';
      this.coupleActionTimer = 8.0;
      this.audio.playInteractSound('coin');
    } else if (choiceId === 'kiss') {
      this.coupleAction = 'kissing';
      this.coupleActionTimer = 3.5;
      this.audio.playInteractSound('coin');
    }
    if (outcome.restUntilMorning) {
      this.restAtFarmhouse();
      this.closeWifeDialogue();
      return;
    }

    this.activeDialogue = outcome.session;
    this.saveGame(false);
    this.emitHud();
  }

  public closeWifeDialogue(): void {
    if (!this.activeDialogue) return;
    this.activeDialogue = null;
    this.emitHud();
  }

  public triggerInteract(): void {
    this.audio.unlock();
    if (this.activeDialogue) {
      return;
    }
    if (this.activeVehicleId) {
      this.exitVehicle();
      return;
    }
    if (this.horseMounted) {
      this.dismountHorse();
      return;
    }

    this.interactAnimTimer = 0.42;

    if (this.isIndoors) {
      if (!this.nearbyTarget) return;
      if (this.nearbyTarget.id === 'wife_claire') {
        this.openWifeDialogue();
        return;
      }
      if (this.nearbyTarget.id === 'interior_exit_door') {
        this.exitFarmhouse();
        return;
      }
      if (this.nearbyTarget.id === 'interior_bedroom_bed') {
        this.restAtFarmhouse();
        return;
      }
      if (this.nearbyTarget.id === 'interior_kitchen_stove') {
        this.health = Math.min(100, this.health + 25);
        this.stamina = Math.min(this.maxStamina, this.stamina + 35);
        this.audio.playInteractSound('coin');
        this.callbacks.onInteractMessage({
          id: 'kitchen_meal',
          title: 'Warm Farmhouse Meal',
          subtitle: '+25 Health · +35 Stamina',
          description: 'Fresh soup and bread from the cast-iron stove restore your energy.',
          soundType: 'coin',
          position: this.playerPos,
          radius: 2,
          actionLabel: 'OK',
        });
        this.emitHud();
        return;
      }
      if (this.nearbyTarget.id === 'interior_fireplace') {
        this.stamina = Math.min(this.maxStamina, this.stamina + 12);
        this.audio.playInteractSound('wood');
        this.callbacks.onInteractMessage(this.nearbyTarget);
        this.emitHud();
        return;
      }
      this.audio.playInteractSound(this.nearbyTarget.soundType);
      this.callbacks.onInteractMessage(this.nearbyTarget);
      return;
    }

    if (this.nearbyDynamicKind) {
      if (this.nearbyDynamicKind.type === 'vehicle') {
        const targetVehId = this.nearbyDynamicKind.vehicleId;
        const v = this.liveVehicles.find((item) => item.record.id === targetVehId);
        if (v) {
          if (VEHICLE_CATALOG[v.record.kind].canDrive) {
            this.enterVehicle(v.record.id);
          } else {
            this.audio.playInteractSound('wood');
            this.callbacks.onInteractMessage({
              id: `inspect_${v.record.id}`,
              title: v.record.name,
              subtitle: 'Towable Utility Trailer',
              description: 'Back a Pickup Truck or Farm Tractor near the drawbar tongue and press T to hitch!',
              soundType: 'wood',
              position: v.root.position,
              radius: 3.4,
              actionLabel: 'Inspect',
            });
          }
          return;
        }
      } else if (this.nearbyDynamicKind.type === 'animal') {
        const targetAnimalId = this.nearbyDynamicKind.animalId;
        const inst = this.liveAnimals.find((a) => a.record.id === targetAnimalId);
        if (inst) {
          if (inst.record.produceReady && inst.record.produceType) {
            this.collectAnimalProduce(inst.record.id);
          } else if (!inst.record.fed) {
            this.feedAnimal(inst.record.id);
          } else {
            const cat = ANIMAL_CATALOG[inst.record.species];
            this.audio.playInteractSound(cat.soundType);
            this.callbacks.onInteractMessage({
              id: `greet_${inst.record.id}`,
              title: inst.record.name,
              subtitle: `${cat.label}${inst.record.isBaby ? ' (Baby)' : ''}`,
              description: inst.record.produceType
                ? `Happy & fed! ${cat.produceLabel} progress: ${Math.round(inst.record.produceProgress)}%.`
                : `${inst.record.name} is well fed and enjoying the sunny ranch.`,
              soundType: cat.soundType,
              position: inst.group.position,
              radius: 2.8,
              actionLabel: 'Greet',
            });
          }
          return;
        }
      } else if (this.nearbyDynamicKind.type === 'plot') {
        this.handlePlotInteraction(this.nearbyDynamicKind.plotId);
        return;
      }
    }

    if (this.nearbyTarget) {
      if (this.nearbyTarget.id === 'farmhouse') {
        this.enterFarmhouse();
        return;
      }
      if (this.nearbyTarget.id === 'horse_chestnut') {
        this.mountHorse();
        return;
      }
      if (this.nearbyTarget.id === 'blueprint_bench') {
        this.audio.playInteractSound('wood');
        this.callbacks.onOpenMarketTab?.('construction');
        return;
      }
      if (this.nearbyTarget.id === 'mission_board' || this.nearbyTarget.id === 'village_noticeboard') {
        this.audio.playInteractSound('wood');
        this.callbacks.onOpenMissions?.();
        return;
      }
      if (this.nearbyTarget.id === 'village_market') {
        this.audio.playInteractSound('coin');
        this.callbacks.onOpenMarketTab?.('livestock');
        return;
      }
      this.audio.playInteractSound(this.nearbyTarget.soundType);
      this.callbacks.onInteractMessage(this.nearbyTarget);
    }
  }

  public mountHorse(): void {
    if (this.horseMounted || this.isIndoors) return;
    this.horseMounted = true;
    this.horseFollowing = false;
    this.audio.playInteractSound('horse');

    // Seat player onto Chestnut's saddle
    this.horseRig.saddleSeat.add(this.playerRig.root);
    this.playerRig.root.position.set(0, -0.62, -0.02);
    this.playerRig.visual.rotation.set(0, 0, 0);
    this.playerRig.visual.position.set(0, 0, 0);
    this.playerRig.shadowPlane.visible = false;

    // Realistic saddle posture: thighs straddle, knees flex cleanly into stirrups, forearms grip reins
    this.playerRig.leftLegPivot.rotation.set(-0.78, 0, 0.38);
    this.playerRig.rightLegPivot.rotation.set(-0.78, 0, -0.38);
    this.playerRig.leftShinPivot.rotation.set(0.58, 0, 0);
    this.playerRig.rightShinPivot.rotation.set(0.58, 0, 0);
    this.playerRig.leftArmPivot.rotation.set(-0.45, 0, -0.14);
    this.playerRig.rightArmPivot.rotation.set(-0.45, 0, 0.14);
    this.playerRig.leftForearmPivot.rotation.set(-0.58, 0, 0);
    this.playerRig.rightForearmPivot.rotation.set(-0.58, 0, 0);

    this.callbacks.onInteractMessage({
      id: 'horse_mounted',
      title: 'Mounted Chestnut',
      subtitle: 'Realistic Riding Active',
      description:
        'Use WASD / Joystick to steer, Shift / Run to gallop, Space / Jump to leap fences, and E to dismount.',
      soundType: 'horse',
      position: this.horsePos,
      radius: 3.5,
      actionLabel: 'Dismount',
    });
    this.emitHud();
  }

  public dismountHorse(): void {
    if (!this.horseMounted) return;
    this.horseMounted = false;
    this.horseSpeedKmh = 0;

    // Place player safely to the left side of Chestnut
    const sideX = this.horsePos.x - Math.cos(this.horseYaw) * 1.35;
    const sideZ = this.horsePos.z + Math.sin(this.horseYaw) * 1.35;
    const resolved = this.resolveCollisions(sideX, sideZ, 0.42);
    this.playerPos.set(
      resolved.x,
      Math.max(-0.28, walkableHeightAt(resolved.x, resolved.z)),
      resolved.z
    );
    this.playerVel.set(0, 0, 0);
    this.playerYaw = this.horseYaw;

    this.scene.add(this.playerRig.root);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.visual.rotation.set(0, this.playerYaw, 0);
    this.playerRig.shadowPlane.visible = true;

    this.playerRig.leftLegPivot.rotation.set(0, 0, 0);
    this.playerRig.rightLegPivot.rotation.set(0, 0, 0);
    this.playerRig.leftShinPivot.rotation.set(0, 0, 0);
    this.playerRig.rightShinPivot.rotation.set(0, 0, 0);
    this.playerRig.leftArmPivot.rotation.set(0, 0, 0);
    this.playerRig.rightArmPivot.rotation.set(0, 0, 0);
    this.playerRig.leftForearmPivot.rotation.set(0, 0, 0);
    this.playerRig.rightForearmPivot.rotation.set(0, 0, 0);

    this.emitHud();
  }

  public toggleHorseFollow(): void {
    this.audio.unlock();
    if (this.horseMounted) return;
    this.horseFollowing = !this.horseFollowing;
    this.audio.playWhistle();
    this.callbacks.onInteractMessage({
      id: 'horse_follow',
      title: this.horseFollowing ? 'Chestnut is Following You' : 'Chestnut Waiting',
      subtitle: 'Horse Follow System',
      description: this.horseFollowing
        ? 'You whistled for Chestnut. Your horse will trot after you across the ranch.'
        : 'Chestnut will stay parked here until you mount or whistle again.',
      soundType: 'horse',
      position: this.horsePos,
      radius: 3.5,
      actionLabel: 'Mount Chestnut',
    });
    this.emitHud();
  }

  public feedHorse(): void {
    this.audio.unlock();
    this.horseHunger = Math.min(100, this.horseHunger + 35);
    this.horseHealth = Math.min(100, this.horseHealth + 12);
    this.horseStamina = Math.min(this.horseMaxStamina, this.horseStamina + 20);
    this.audio.playInteractSound('horse');
    this.callbacks.onInteractMessage({
      id: 'horse_feed',
      title: 'Fed Chestnut Fresh Hay',
      subtitle: `Hunger ${Math.round(this.horseHunger)}% · Health ${Math.round(this.horseHealth)}%`,
      description: 'Chestnut munches happily on sweet meadow hay, restoring health and energy.',
      soundType: 'horse',
      position: this.horsePos,
      radius: 3.5,
      actionLabel: 'Mount Chestnut',
    });
    this.emitHud();
  }

  public waterHorse(): void {
    this.audio.unlock();
    this.horseThirst = Math.min(100, this.horseThirst + 40);
    this.horseStamina = Math.min(this.horseMaxStamina, this.horseStamina + 30);
    this.horseHealth = Math.min(100, this.horseHealth + 8);
    this.audio.playInteractSound('horse');
    this.callbacks.onInteractMessage({
      id: 'horse_water',
      title: 'Watered Chestnut',
      subtitle: `Hydration ${Math.round(this.horseThirst)}% · Stamina ${Math.round(this.horseStamina)}%`,
      description: 'Cool spring water refreshes Chestnut for long countryside gallops.',
      soundType: 'horse',
      position: this.horsePos,
      radius: 3.5,
      actionLabel: 'Mount Chestnut',
    });
    this.emitHud();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimeMs) / 1000));
    this.lastTimeMs = now;
    const elapsedSec = now / 1000;

    this.updateDayCycle(dt);
    this.updateDoorAndHearth(dt, elapsedSec);

    if (this.coupleAction !== 'none') {
      this.coupleActionTimer = Math.max(0, this.coupleActionTimer - dt);
      if (this.coupleActionTimer <= 0) {
        this.coupleAction = 'none';
      }
    }

    if (this.activeVehicleId) {
      this.updateActiveVehicle(dt);
      this.updateFreeHorse(dt, elapsedSec);
    } else if (this.horseMounted) {
      this.updateMountedHorse(dt, elapsedSec);
    } else {
      this.updatePlayer(dt);
      if (!this.isIndoors) {
        this.updateFreeHorse(dt, elapsedSec);
      }
    }

    this.updateWife(dt, elapsedSec);
    this.updateAnimals(dt, elapsedSec);
    this.updateCropPlots(dt);
    this.updateOpenWorldAndMissions(dt, elapsedSec);
    this.updateCamera(dt);
    this.scanInteractables();

    this.autoSaveAccum += dt;
    if (this.autoSaveAccum >= 18) {
      this.autoSaveAccum = 0;
      this.saveGame(false);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateDoorAndHearth(dt: number, elapsedSec: number): void {
    if (this.doorSwingTimer > 0) {
      this.doorSwingTimer = Math.max(0, this.doorSwingTimer - dt);
      const openAngle = Math.sin((this.doorSwingTimer / 1.25) * Math.PI) * 1.45;
      if (this.farmhouseDoorPivot) {
        this.farmhouseDoorPivot.rotation.y = -openAngle;
      }
      if (this.interior?.interiorDoorPivot) {
        this.interior.interiorDoorPivot.rotation.y = openAngle;
      }
    } else {
      if (this.farmhouseDoorPivot) this.farmhouseDoorPivot.rotation.y = 0;
      if (this.interior?.interiorDoorPivot) this.interior.interiorDoorPivot.rotation.y = 0;
    }

    if (this.isIndoors && this.interior) {
      const flicker = 1.2 + Math.sin(elapsedSec * 9.5) * 0.16 + Math.cos(elapsedSec * 14.3) * 0.09;
      this.interior.hearthLight.intensity = flicker;
      this.interior.emberMat.emissiveIntensity = 1.35 + Math.sin(elapsedSec * 7.2) * 0.25;
    }
  }

  private updateDayCycle(dt: number): void {
    this.timeOfDayHours += dt * (2 / 60);
    if (this.timeOfDayHours >= 24) {
      this.timeOfDayHours -= 24;
      this.dayCount += 1;
      this.wifeMemory.greetedToday = false;
      this.wifeMemory.fedMealToday = false;
      this.marketBonus = MARKET_DEMAND_POOL[this.dayCount % MARKET_DEMAND_POOL.length];
    }

    const activeVeh = this.activeVehicleId
      ? this.liveVehicles.find((v) => v.record.id === this.activeVehicleId)
      : null;
    const focusPos = activeVeh ? activeVeh.root.position : this.horseMounted ? this.horsePos : this.playerPos;
    const sunAngle = ((this.timeOfDayHours - 6) / 12) * Math.PI;
    const sunElev = Math.sin(sunAngle);
    const sunHoriz = Math.cos(sunAngle);

    this.sunLight.position.set(
      focusPos.x + sunHoriz * 55,
      Math.max(8, sunElev * 65),
      focusPos.z + 28
    );
    this.sunLight.target.position.set(focusPos.x, 0, focusPos.z);

    const isRain = this.weather === 'rain';
    const dayLight = THREE.MathUtils.clamp(sunElev * 1.4, 0.15, 1) * (isRain ? 0.68 : 1.0);
    this.sunLight.intensity = this.isIndoors ? 0.45 : 0.4 + dayLight * 1.32;
    this.hemiLight.intensity = this.isIndoors ? 0.68 : 0.32 + dayLight * 0.53;

    if (!this.isIndoors) {
      if (sunElev > 0.35) {
        _fogTmp.copy(_skyDay);
        if (isRain) _fogTmp.lerp(_skyRain, 0.72);
        (this.scene.background as THREE.Color).copy(_fogTmp);
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.copy(_fogDay);
          if (isRain) this.scene.fog.color.lerp(_fogRain, 0.75);
        }
      } else if (sunElev > -0.05) {
        const t = THREE.MathUtils.clamp((sunElev + 0.05) / 0.4, 0, 1);
        _fogTmp.copy(_skyGolden).lerp(_skyDay, t);
        if (isRain) _fogTmp.lerp(_skyRain, 0.65);
        (this.scene.background as THREE.Color).copy(_fogTmp);
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.copy(_skyGolden).lerp(_skyDay, t);
          if (isRain) this.scene.fog.color.lerp(_fogRain, 0.7);
        }
      } else {
        const t = THREE.MathUtils.clamp((sunElev + 0.35) / 0.3, 0, 1);
        _fogTmp.copy(_skyDusk).lerp(_skyGolden, t);
        (this.scene.background as THREE.Color).copy(_fogTmp);
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.copy(_fogTmp);
        }
      }
    }

    const cloudSpeedMult = this.weather === 'breezy' ? 1.8 : this.weather === 'rain' ? 2.2 : 1.0;
    for (const c of this.clouds) {
      c.group.position.x += c.speed * cloudSpeedMult * dt;
      if (c.group.position.x > 165) {
        c.group.position.x = -165;
      }
    }
  }

  private getInputAxes(): { ix: number; iy: number; wantsSprint: boolean } {
    let ix = this.mobileInput.moveX;
    let iy = this.mobileInput.moveY;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) iy += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) iy -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;

    const inputLen = Math.hypot(ix, iy);
    if (inputLen > 1) {
      ix /= inputLen;
      iy /= inputLen;
    }

    const wantsSprint =
      Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']) || this.mobileInput.sprint;

    return { ix, iy, wantsSprint };
  }

  private updatePlayer(dt: number): void {
    const rawAxes = this.getInputAxes();
    const ix = this.activeDialogue ? 0 : rawAxes.ix;
    const iy = this.activeDialogue ? 0 : rawAxes.iy;
    const wantsSprint = this.activeDialogue ? false : rawAxes.wantsSprint;

    _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)).normalize();
    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)).normalize();
    _moveDir.set(0, 0, 0).addScaledVector(_right, ix).addScaledVector(_forward, iy);

    const hasInput = _moveDir.lengthSq() > 0.002;
    if (hasInput) _moveDir.normalize();

    const isSprinting = !this.isIndoors && wantsSprint && hasInput && this.stamina > 2;

    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - 18 * dt);
    } else {
      const regenMult = 1 + (this.upgrades.farmhouse - 1) * 0.25;
      this.stamina = Math.min(this.maxStamina, this.stamina + 14 * regenMult * dt);
    }

    const targetSpeed = this.isIndoors ? 3.8 : isSprinting ? 9.4 : 5.4;
    const targetVx = hasInput ? _moveDir.x * targetSpeed : 0;
    const targetVz = hasInput ? _moveDir.z * targetSpeed : 0;

    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, 11, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, 11, dt);
    this.playerVel.y -= 20 * dt;

    const nextX = this.playerPos.x + this.playerVel.x * dt;
    const nextZ = this.playerPos.z + this.playerVel.z * dt;

    let groundY: number;
    if (this.isIndoors) {
      const resolved = this.resolveInteriorCollisions(nextX, nextZ, 0.36, true);
      this.playerPos.x = THREE.MathUtils.clamp(resolved.x, INTERIOR_BOUNDS.minX, INTERIOR_BOUNDS.maxX);
      this.playerPos.z = THREE.MathUtils.clamp(resolved.z, INTERIOR_BOUNDS.minZ, INTERIOR_BOUNDS.maxZ);
      groundY = INTERIOR_ORIGIN.y;
    } else {
      const resolved = this.resolveCollisions(nextX, nextZ, 0.42);
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      const dist = Math.hypot(this.playerPos.x, this.playerPos.z);
      if (dist > PLAYABLE_RADIUS) {
        const clampScale = PLAYABLE_RADIUS / dist;
        this.playerPos.x *= clampScale;
        this.playerPos.z *= clampScale;
      }
      groundY = Math.max(-0.28, walkableHeightAt(this.playerPos.x, this.playerPos.z));
    }

    this.playerPos.y += this.playerVel.y * dt;
    if (this.playerPos.y <= groundY) {
      this.playerPos.y = groundY;
      this.playerVel.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    this.playerRig.root.position.copy(this.playerPos);

    if (this.cameraMode === 'first-person') {
      this.playerYaw = this.camYaw + Math.PI;
    } else if (hasInput) {
      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, 12 * dt);
    }
    this.playerRig.visual.rotation.y = this.playerYaw;
    this.playerRig.shadowPlane.position.y = groundY - this.playerPos.y + 0.04;

    // Realistic eye blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 3.1 + ((Math.abs(Math.sin(this.walkCycle)) * 1.8) % 2.2);
    }
    const lidRot = this.blinkTimer < 0.14 ? 0.25 : -0.35;
    this.playerRig.leftEyelid.rotation.x = lidRot;
    this.playerRig.rightEyelid.rotation.x = lidRot;

    if (this.interactAnimTimer > 0) {
      this.interactAnimTimer = Math.max(0, this.interactAnimTimer - dt);
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (!this.isGrounded) {
      this.playerRig.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLegPivot.rotation.x, -0.42, 10, dt);
      this.playerRig.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLegPivot.rotation.x, 0.32, 10, dt);
      this.playerRig.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.leftShinPivot.rotation.x, 0.65, 10, dt);
      this.playerRig.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.rightShinPivot.rotation.x, 0.25, 10, dt);
      this.playerRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArmPivot.rotation.x, -0.75, 10, dt);
      this.playerRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArmPivot.rotation.x, -0.75, 10, dt);
      this.playerRig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.leftForearmPivot.rotation.x, -0.45, 10, dt);
      this.playerRig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.rightForearmPivot.rotation.x, -0.45, 10, dt);
    } else if (horizSpeed > 0.35) {
      const freq = isSprinting ? 12.2 : 8.0;
      const amp = isSprinting ? 0.64 : 0.42;
      this.walkCycle += dt * freq;
      const s = Math.sin(this.walkCycle);
      const swing = s * amp;
      this.playerRig.leftLegPivot.rotation.x = swing;
      this.playerRig.rightLegPivot.rotation.x = -swing;
      this.playerRig.leftShinPivot.rotation.x = Math.max(0.05, Math.cos(this.walkCycle) * (isSprinting ? 0.72 : 0.44));
      this.playerRig.rightShinPivot.rotation.x = Math.max(0.05, -Math.cos(this.walkCycle) * (isSprinting ? 0.72 : 0.44));

      this.playerRig.leftArmPivot.rotation.x = -swing * 0.8;
      this.playerRig.rightArmPivot.rotation.x = swing * 0.8;
      this.playerRig.leftForearmPivot.rotation.x = isSprinting ? -0.82 : -0.34 - Math.max(0, swing) * 0.25;
      this.playerRig.rightForearmPivot.rotation.x = isSprinting ? -0.82 : -0.34 - Math.max(0, -swing) * 0.25;
      this.playerRig.torsoGroup.rotation.y = s * 0.08;
      this.playerRig.visual.position.y = Math.abs(Math.cos(this.walkCycle)) * 0.05;
      this.audio.playFootstep(isSprinting);
    } else {
      this.walkCycle += dt * 2.0;
      this.playerRig.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLegPivot.rotation.x, 0, 10, dt);
      this.playerRig.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLegPivot.rotation.x, 0, 10, dt);
      this.playerRig.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.leftShinPivot.rotation.x, 0, 10, dt);
      this.playerRig.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.rightShinPivot.rotation.x, 0, 10, dt);
      this.playerRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArmPivot.rotation.x, Math.sin(this.walkCycle) * 0.04, 8, dt);
      this.playerRig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.leftForearmPivot.rotation.x, -0.14, 8, dt);

      if (this.interactAnimTimer > 0) {
        const reach = Math.sin((this.interactAnimTimer / 0.42) * Math.PI);
        this.playerRig.rightArmPivot.rotation.x = -reach * 0.95;
        this.playerRig.rightForearmPivot.rotation.x = -reach * 0.45;
      } else {
        this.playerRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArmPivot.rotation.x, -Math.sin(this.walkCycle) * 0.04, 8, dt);
        this.playerRig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.rightForearmPivot.rotation.x, -0.14, 8, dt);
      }
      this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.y, 0, 8, dt);
      this.playerRig.torsoGroup.position.y = 0.96 + Math.sin(this.walkCycle) * 0.008;
      this.playerRig.visual.position.y = THREE.MathUtils.damp(this.playerRig.visual.position.y, 0, 8, dt);
    }
  }

  private resolveInteriorCollisions(
    x: number,
    z: number,
    radius: number,
    collideWithWife = false
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    if (this.interior) {
      for (const c of this.interior.colliders) {
        const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
        const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = radius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            rx += radius;
          }
        }
      }
    }
    if (collideWithWife && this.isIndoors) {
      const dx = rx - this.wifePos.x;
      const dz = rz - this.wifePos.z;
      const minDist = radius + 0.36;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = minDist - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }
    return { x: rx, z: rz };
  }

  private updateWife(dt: number, elapsedSec: number): void {
    if (this.coupleAction !== 'none' && this.isIndoors) {
      const hearthX = INTERIOR_ORIGIN.x - 3.4;
      const hearthZ = INTERIOR_ORIGIN.z + 1.5;
      this.wifePos.set(hearthX - 0.42, 0, hearthZ);
      this.playerPos.set(hearthX + 0.42, 0, hearthZ);
      this.playerRig.root.position.copy(this.playerPos);
      this.wifePos.y = INTERIOR_ORIGIN.y;
      this.wifeRig.root.position.copy(this.wifePos);

      this.wifeYaw = Math.PI / 2;
      this.playerYaw = -Math.PI / 2;
      this.wifeRig.visual.rotation.y = this.wifeYaw;
      this.playerRig.visual.rotation.y = this.playerYaw;

      if (this.coupleAction === 'dancing') {
        const dPhase = elapsedSec * 5.5;
        const sway = Math.sin(dPhase) * 0.48;
        this.wifeRig.leftArmPivot.rotation.set(-0.62, 0, 1.25 + sway * 0.35);
        this.wifeRig.rightArmPivot.rotation.set(-0.62, 0, -1.25 - sway * 0.35);
        this.playerRig.leftArmPivot.rotation.set(-0.62, 0, -1.25 - sway * 0.35);
        this.playerRig.rightArmPivot.rotation.set(-0.62, 0, 1.25 + sway * 0.35);
        this.wifeRig.visual.position.y = Math.abs(Math.sin(dPhase * 2)) * 0.055;
        this.playerRig.visual.position.y = Math.abs(Math.sin(dPhase * 2)) * 0.055;
      } else if (this.coupleAction === 'kissing') {
        this.wifeRig.leftArmPivot.rotation.set(-0.52, 0, 0.42);
        this.wifeRig.rightArmPivot.rotation.set(-0.52, 0, -0.42);
        this.playerRig.leftArmPivot.rotation.set(-0.52, 0, -0.42);
        this.playerRig.rightArmPivot.rotation.set(-0.52, 0, 0.42);
        this.wifeRig.headGroup.rotation.y = 0.28;
        this.playerRig.headGroup.rotation.y = -0.28;
      }
      return;
    }

    const routine = getWifeRoutine(this.timeOfDayHours, elapsedSec);
    this.wifeMemory.activity = routine.activity;
    this.wifeMemory.activityLabel = routine.label;

    if (this.wifeWaveTimer > 0) {
      this.wifeWaveTimer = Math.max(0, this.wifeWaveTimer - dt);
    }

    const distToPlayer = Math.hypot(
      this.playerPos.x - this.wifePos.x,
      this.playerPos.z - this.wifePos.z
    );
    const shouldGreetOrTalk = this.isIndoors && (this.activeDialogue !== null || distToPlayer < 3.1);

    let wifeMoving = false;
    if (!shouldGreetOrTalk) {
      const dx = routine.targetX - this.wifePos.x;
      const dz = routine.targetZ - this.wifePos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.14) {
        wifeMoving = true;
        const step = Math.min(dist, 1.35 * dt);
        const nextX = this.wifePos.x + (dx / dist) * step;
        const nextZ = this.wifePos.z + (dz / dist) * step;
        const resolved = this.resolveInteriorCollisions(nextX, nextZ, 0.34, false);
        this.wifePos.x = THREE.MathUtils.clamp(resolved.x, INTERIOR_BOUNDS.minX, INTERIOR_BOUNDS.maxX);
        this.wifePos.z = THREE.MathUtils.clamp(resolved.z, INTERIOR_BOUNDS.minZ, INTERIOR_BOUNDS.maxZ);
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - this.wifeYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.wifeYaw += diff * Math.min(1, 7 * dt);
      } else {
        let diff = routine.facingYaw - this.wifeYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.wifeYaw += diff * Math.min(1, 5 * dt);
      }
    } else {
      const targetYaw = Math.atan2(
        this.playerPos.x - this.wifePos.x,
        this.playerPos.z - this.wifePos.z
      );
      let diff = targetYaw - this.wifeYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.wifeYaw += diff * Math.min(1, 7 * dt);
    }

    this.wifePos.y = INTERIOR_ORIGIN.y;
    this.wifeRig.root.position.copy(this.wifePos);
    this.wifeRig.visual.rotation.y = this.wifeYaw;

    // Blinking
    this.wifeBlinkTimer -= dt;
    if (this.wifeBlinkTimer <= 0) {
      this.wifeBlinkTimer = 2.8 + (Math.abs(Math.sin(elapsedSec)) * 2.0);
    }
    const wLidRot = this.wifeBlinkTimer < 0.13 ? 0.25 : -0.35;
    this.wifeRig.leftEyelid.rotation.x = wLidRot;
    this.wifeRig.rightEyelid.rotation.x = wLidRot;

    const w = this.wifeRig;
    if (wifeMoving) {
      this.wifeWalkCycle += dt * 6.8;
      const swing = Math.sin(this.wifeWalkCycle) * 0.34;
      w.leftLegPivot.rotation.x = swing;
      w.rightLegPivot.rotation.x = -swing;
      w.leftShinPivot.rotation.x = Math.max(0.04, Math.cos(this.wifeWalkCycle) * 0.36);
      w.rightShinPivot.rotation.x = Math.max(0.04, -Math.cos(this.wifeWalkCycle) * 0.36);
      w.leftArmPivot.rotation.x = -swing * 0.65;
      w.rightArmPivot.rotation.x = swing * 0.65;
      w.leftForearmPivot.rotation.x = -0.22;
      w.rightForearmPivot.rotation.x = -0.22;
      w.visual.position.y = Math.abs(Math.cos(this.wifeWalkCycle)) * 0.032;
    } else {
      w.leftLegPivot.rotation.x = THREE.MathUtils.damp(w.leftLegPivot.rotation.x, 0, 8, dt);
      w.rightLegPivot.rotation.x = THREE.MathUtils.damp(w.rightLegPivot.rotation.x, 0, 8, dt);
      w.leftShinPivot.rotation.x = THREE.MathUtils.damp(w.leftShinPivot.rotation.x, 0, 8, dt);
      w.rightShinPivot.rotation.x = THREE.MathUtils.damp(w.rightShinPivot.rotation.x, 0, 8, dt);
      w.visual.position.y = THREE.MathUtils.damp(w.visual.position.y, 0, 8, dt);

      if (this.wifeWaveTimer > 0) {
        w.rightArmPivot.rotation.set(-0.6, 0, 2.1 + Math.sin(elapsedSec * 9.5) * 0.28);
        w.rightForearmPivot.rotation.x = -0.35;
        w.leftArmPivot.rotation.set(0.05, 0, 0);
        w.leftForearmPivot.rotation.x = -0.15;
      } else if (shouldGreetOrTalk) {
        const talkGesture = Math.sin(elapsedSec * 3.4) * 0.14;
        w.rightArmPivot.rotation.set(-0.38 + talkGesture, 0, 0.05);
        w.rightForearmPivot.rotation.x = -0.48 - talkGesture * 0.5;
        w.leftArmPivot.rotation.set(-0.22 - talkGesture * 0.5, 0, -0.05);
        w.leftForearmPivot.rotation.x = -0.36;
        w.headGroup.rotation.y = Math.sin(elapsedSec * 1.8) * 0.08;
      } else if (routine.activity === 'cooking' || routine.activity === 'supper') {
        w.rightArmPivot.rotation.set(-0.65, 0, 0);
        w.rightForearmPivot.rotation.set(-0.55, Math.sin(elapsedSec * 4.5) * 0.25, 0);
        w.leftArmPivot.rotation.set(-0.42, 0, 0);
        w.leftForearmPivot.rotation.set(-0.4, 0, 0);
      } else if (routine.activity === 'cleaning') {
        w.rightArmPivot.rotation.set(-0.5 + Math.sin(elapsedSec * 4.2) * 0.25, 0, 0);
        w.rightForearmPivot.rotation.x = -0.4;
        w.leftArmPivot.rotation.set(-0.12, 0, 0);
        w.leftForearmPivot.rotation.x = -0.25;
      } else {
        w.rightArmPivot.rotation.set(Math.sin(elapsedSec * 1.4) * 0.04, 0, 0);
        w.leftArmPivot.rotation.set(-Math.sin(elapsedSec * 1.4) * 0.04, 0, 0);
        w.rightForearmPivot.rotation.set(-0.25, 0, 0);
        w.leftForearmPivot.rotation.set(-0.25, 0, 0);
      }
      w.torsoGroup.position.y = 0.88 + Math.sin(elapsedSec * 2.1) * 0.007;
    }
  }

  private updateMountedHorse(dt: number, elapsedSec: number): void {
    const { ix, iy, wantsSprint } = this.getInputAxes();

    _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)).normalize();
    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)).normalize();
    _moveDir.set(0, 0, 0).addScaledVector(_right, ix).addScaledVector(_forward, iy);

    const hasInput = _moveDir.lengthSq() > 0.002;
    if (hasInput) _moveDir.normalize();

    const isGalloping = wantsSprint && hasInput && this.horseStamina > 2;
    if (isGalloping) {
      this.horseStamina = Math.max(0, this.horseStamina - 13 * dt);
      this.horseHunger = Math.max(0, this.horseHunger - 0.55 * dt);
      this.horseThirst = Math.max(0, this.horseThirst - 0.75 * dt);
    } else {
      const careFactor = (this.horseHunger > 20 && this.horseThirst > 20) ? 1.0 : 0.45;
      const stableRegenMult = 1 + (this.upgrades.stable - 1) * 0.25;
      this.horseStamina = Math.min(
        this.horseMaxStamina,
        this.horseStamina + 16 * careFactor * stableRegenMult * dt
      );
      this.horseHunger = Math.max(0, this.horseHunger - 0.12 * dt);
      this.horseThirst = Math.max(0, this.horseThirst - 0.15 * dt);
    }

    const gallopSpeed = this.upgrades.stable >= 3 ? 16.5 : 14.4;
    const targetSpeed = isGalloping ? gallopSpeed : 7.0;
    const targetVx = hasInput ? _moveDir.x * targetSpeed : 0;
    const targetVz = hasInput ? _moveDir.z * targetSpeed : 0;

    this.horseVel.x = THREE.MathUtils.damp(this.horseVel.x, targetVx, 8.5, dt);
    this.horseVel.z = THREE.MathUtils.damp(this.horseVel.z, targetVz, 8.5, dt);
    this.horseVel.y -= 20 * dt;

    const nextX = this.horsePos.x + this.horseVel.x * dt;
    const nextZ = this.horsePos.z + this.horseVel.z * dt;
    // Allow jumping cleanly over fences (when airborne above 0.85m above ground)
    const groundAhead = walkableHeightAt(nextX, nextZ);
    const jumpingOverFence = !this.horseGrounded && this.horsePos.y - groundAhead > 0.85;
    const resolved = jumpingOverFence
      ? { x: nextX, z: nextZ }
      : this.resolveCollisions(nextX, nextZ, 0.72, true);
    this.horsePos.x = resolved.x;
    this.horsePos.z = resolved.z;

    const dist = Math.hypot(this.horsePos.x, this.horsePos.z);
    if (dist > PLAYABLE_RADIUS) {
      const clampScale = PLAYABLE_RADIUS / dist;
      this.horsePos.x *= clampScale;
      this.horsePos.z *= clampScale;
    }

    const groundY = Math.max(-0.28, walkableHeightAt(this.horsePos.x, this.horsePos.z));
    this.horsePos.y += this.horseVel.y * dt;
    if (this.horsePos.y <= groundY) {
      this.horsePos.y = groundY;
      this.horseVel.y = 0;
      this.horseGrounded = true;
    } else {
      this.horseGrounded = false;
    }

    if (hasInput) {
      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.horseYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.horseYaw += diff * Math.min(1, 7.5 * dt);
    }

    this.horseRig.root.position.copy(this.horsePos);
    this.horseRig.visual.rotation.y = this.horseYaw;
    this.horseRig.shadowPlane.position.y = groundY - this.horsePos.y + 0.04;

    // Sync player world position reference with horse
    this.playerPos.copy(this.horsePos);

    const horizSpeed = Math.hypot(this.horseVel.x, this.horseVel.z);
    this.horseSpeedKmh = Math.round(horizSpeed * 3.2);
    this.animateHorseGait(dt, elapsedSec, horizSpeed, isGalloping, true);
  }

  private updateFreeHorse(dt: number, elapsedSec: number): void {
    // Regenerate stamina slowly when resting
    this.horseStamina = Math.min(this.horseMaxStamina, this.horseStamina + 14 * dt);

    let horizSpeed = 0;
    let isTrotting = false;

    if (this.horseFollowing) {
      _horseFollowVec.subVectors(this.playerPos, this.horsePos);
      _horseFollowVec.y = 0;
      const dist = _horseFollowVec.length();

      if (dist > 3.1) {
        _horseFollowVec.normalize();
        const followSpeed = dist > 10 ? 9.5 : 5.6;
        isTrotting = dist > 10;

        this.horseVel.x = THREE.MathUtils.damp(this.horseVel.x, _horseFollowVec.x * followSpeed, 7, dt);
        this.horseVel.z = THREE.MathUtils.damp(this.horseVel.z, _horseFollowVec.z * followSpeed, 7, dt);

        const targetYaw = Math.atan2(_horseFollowVec.x, _horseFollowVec.z);
        let diff = targetYaw - this.horseYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.horseYaw += diff * Math.min(1, 6.5 * dt);
      } else {
        this.horseVel.x = THREE.MathUtils.damp(this.horseVel.x, 0, 9, dt);
        this.horseVel.z = THREE.MathUtils.damp(this.horseVel.z, 0, 9, dt);
      }
    } else {
      this.horseVel.x = THREE.MathUtils.damp(this.horseVel.x, 0, 9, dt);
      this.horseVel.z = THREE.MathUtils.damp(this.horseVel.z, 0, 9, dt);
    }

    const nextX = this.horsePos.x + this.horseVel.x * dt;
    const nextZ = this.horsePos.z + this.horseVel.z * dt;
    const resolved = this.resolveCollisions(nextX, nextZ, 0.65, true);
    this.horsePos.x = resolved.x;
    this.horsePos.z = resolved.z;

    const groundY = Math.max(-0.28, walkableHeightAt(this.horsePos.x, this.horsePos.z));
    this.horsePos.y = THREE.MathUtils.damp(this.horsePos.y, groundY, 12, dt);

    this.horseRig.root.position.copy(this.horsePos);
    this.horseRig.visual.rotation.y = this.horseYaw;
    this.horseRig.shadowPlane.position.y = groundY - this.horsePos.y + 0.04;

    horizSpeed = Math.hypot(this.horseVel.x, this.horseVel.z);
    this.horseSpeedKmh = Math.round(horizSpeed * 3.2);
    this.animateHorseGait(dt, elapsedSec, horizSpeed, isTrotting, false);
  }

  private animateHorseGait(
    dt: number,
    elapsedSec: number,
    horizSpeed: number,
    isGallop: boolean,
    playAudio: boolean
  ): void {
    const h = this.horseRig;
    if (!this.horseGrounded) {
      // Athletic jump pose with knee/hock flexion
      h.flLegPivot.rotation.x = THREE.MathUtils.damp(h.flLegPivot.rotation.x, -0.82, 12, dt);
      h.frLegPivot.rotation.x = THREE.MathUtils.damp(h.frLegPivot.rotation.x, -0.76, 12, dt);
      h.blLegPivot.rotation.x = THREE.MathUtils.damp(h.blLegPivot.rotation.x, 0.72, 12, dt);
      h.brLegPivot.rotation.x = THREE.MathUtils.damp(h.brLegPivot.rotation.x, 0.78, 12, dt);
      h.flLowerPivot.rotation.x = THREE.MathUtils.damp(h.flLowerPivot.rotation.x, 1.05, 12, dt);
      h.frLowerPivot.rotation.x = THREE.MathUtils.damp(h.frLowerPivot.rotation.x, 1.05, 12, dt);
      h.blLowerPivot.rotation.x = THREE.MathUtils.damp(h.blLowerPivot.rotation.x, -0.45, 12, dt);
      h.brLowerPivot.rotation.x = THREE.MathUtils.damp(h.brLowerPivot.rotation.x, -0.45, 12, dt);
      h.bodyGroup.rotation.x = THREE.MathUtils.damp(
        h.bodyGroup.rotation.x,
        THREE.MathUtils.clamp(-this.horseVel.y * 0.035, -0.25, 0.25),
        10,
        dt
      );
      return;
    }

    if (horizSpeed > 0.4) {
      const freq = isGallop ? 15.0 : 8.5;
      const amp = isGallop ? 0.7 : 0.44;
      this.horseGaitCycle += dt * freq;

      if (isGallop) {
        const pFL = this.horseGaitCycle;
        const pFR = this.horseGaitCycle + 0.38;
        const pBL = this.horseGaitCycle + 2.15;
        const pBR = this.horseGaitCycle + 2.52;
        h.flLegPivot.rotation.x = Math.sin(pFL) * amp;
        h.frLegPivot.rotation.x = Math.sin(pFR) * amp;
        h.blLegPivot.rotation.x = Math.sin(pBL) * amp;
        h.brLegPivot.rotation.x = Math.sin(pBR) * amp;
        h.flLowerPivot.rotation.x = Math.max(0, Math.cos(pFL) * 0.85);
        h.frLowerPivot.rotation.x = Math.max(0, Math.cos(pFR) * 0.85);
        h.blLowerPivot.rotation.x = -Math.max(0, Math.cos(pBL) * 0.55);
        h.brLowerPivot.rotation.x = -Math.max(0, Math.cos(pBR) * 0.55);
        h.bodyGroup.position.y = Math.abs(Math.sin(this.horseGaitCycle)) * 0.11;
        h.bodyGroup.rotation.x = Math.cos(this.horseGaitCycle) * 0.08;
        h.headPivot.rotation.x = Math.sin(this.horseGaitCycle) * 0.11;
        h.tailPivot.rotation.x = 0.55 + Math.sin(this.horseGaitCycle * 2) * 0.12;
      } else {
        const s = Math.sin(this.horseGaitCycle) * amp;
        const c = Math.cos(this.horseGaitCycle);
        h.flLegPivot.rotation.x = s;
        h.brLegPivot.rotation.x = s;
        h.frLegPivot.rotation.x = -s;
        h.blLegPivot.rotation.x = -s;
        h.flLowerPivot.rotation.x = Math.max(0, c * 0.5);
        h.frLowerPivot.rotation.x = Math.max(0, -c * 0.5);
        h.blLowerPivot.rotation.x = -Math.max(0, -c * 0.35);
        h.brLowerPivot.rotation.x = -Math.max(0, c * 0.35);
        h.bodyGroup.position.y = Math.abs(c) * 0.042;
        h.bodyGroup.rotation.x = THREE.MathUtils.damp(h.bodyGroup.rotation.x, 0, 10, dt);
        h.headPivot.rotation.x = Math.sin(this.horseGaitCycle * 2) * 0.06;
        h.tailPivot.rotation.x = 0.15;
      }

      if (playAudio) {
        this.audio.playHoofstep(isGallop);
      }
    } else {
      h.flLegPivot.rotation.x = THREE.MathUtils.damp(h.flLegPivot.rotation.x, 0, 10, dt);
      h.frLegPivot.rotation.x = THREE.MathUtils.damp(h.frLegPivot.rotation.x, 0, 10, dt);
      h.blLegPivot.rotation.x = THREE.MathUtils.damp(h.blLegPivot.rotation.x, 0, 10, dt);
      h.brLegPivot.rotation.x = THREE.MathUtils.damp(h.brLegPivot.rotation.x, 0, 10, dt);
      h.flLowerPivot.rotation.x = THREE.MathUtils.damp(h.flLowerPivot.rotation.x, 0, 10, dt);
      h.frLowerPivot.rotation.x = THREE.MathUtils.damp(h.frLowerPivot.rotation.x, 0, 10, dt);
      h.blLowerPivot.rotation.x = THREE.MathUtils.damp(h.blLowerPivot.rotation.x, 0, 10, dt);
      h.brLowerPivot.rotation.x = THREE.MathUtils.damp(h.brLowerPivot.rotation.x, 0, 10, dt);
      h.bodyGroup.position.y = THREE.MathUtils.damp(h.bodyGroup.position.y, 0, 8, dt);
      h.bodyGroup.rotation.x = THREE.MathUtils.damp(h.bodyGroup.rotation.x, 0, 8, dt);
      h.headPivot.rotation.x = Math.sin(elapsedSec * 1.1) * 0.1;
      h.tailPivot.rotation.x = 0;
      h.tailPivot.rotation.z = Math.sin(elapsedSec * 3.1) * 0.22;
    }
  }

  private resolveCollisions(
    x: number,
    z: number,
    radius: number,
    skipHorseBox = false
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    for (const c of this.colliders) {
      const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          rx += radius;
        }
      }
    }

    // Dynamic circular collision with unmounted Chestnut
    if (!skipHorseBox && !this.horseMounted) {
      const dx = rx - this.horsePos.x;
      const dz = rz - this.horsePos.z;
      const minDist = radius + 0.65;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = minDist - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }

    // Dynamic circular collision with parked vehicles
    for (const v of this.liveVehicles) {
      if (v.record.id === this.activeVehicleId) continue;
      const cat = VEHICLE_CATALOG[v.record.kind];
      const dx = rx - v.root.position.x;
      const dz = rz - v.root.position.z;
      const minDist = radius + cat.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = minDist - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }

    return { x: rx, z: rz };
  }

  private updateActiveVehicle(dt: number): void {
    const v = this.liveVehicles.find((item) => item.record.id === this.activeVehicleId);
    if (!v) return;

    const cat = VEHICLE_CATALOG[v.record.kind];
    const { ix, iy, wantsSprint } = this.getInputAxes();

    // Forward/Reverse throttle & fuel usage
    const hasFuel = v.record.fuel > 0.2;
    const boostMult = wantsSprint && hasFuel ? 1.28 : 1.0;
    const maxF = hasFuel ? cat.maxSpeedMs * boostMult : 2.5;
    const maxR = -maxF * 0.45;

    let targetSpeed = 0;
    if (iy > 0.05) {
      targetSpeed = iy * maxF;
    } else if (iy < -0.05) {
      targetSpeed = iy * -maxR;
    }

    v.speedMs = THREE.MathUtils.damp(v.speedMs, targetSpeed, iy === 0 ? 3.8 : 5.5, dt);

    if (Math.abs(v.speedMs) > 0.25 && hasFuel) {
      const burnRate = wantsSprint ? 0.55 : 0.25;
      v.record.fuel = Math.max(0, v.record.fuel - burnRate * dt);
    }

    // Speed-sensitive Ackermann-style turning
    if (Math.abs(v.speedMs) > 0.35 && Math.abs(ix) > 0.05) {
      const steerSign = v.speedMs >= 0 ? 1 : -1;
      const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speedMs) / 4.5, 0.35, 1.0);
      v.root.rotation.y -= ix * cat.turnRate * steerSign * speedFactor * dt;
    }

    const yaw = v.root.rotation.y;
    const nextX = v.root.position.x + Math.sin(yaw) * v.speedMs * dt;
    const nextZ = v.root.position.z + Math.cos(yaw) * v.speedMs * dt;
    const resolved = this.resolveCollisionsForVehicle(nextX, nextZ, cat.radius, v.record.id);

    v.root.position.x = THREE.MathUtils.clamp(resolved.x, -PLAYABLE_RADIUS, PLAYABLE_RADIUS);
    v.root.position.z = THREE.MathUtils.clamp(resolved.z, -PLAYABLE_RADIUS, PLAYABLE_RADIUS);
    const groundY = Math.max(-0.28, walkableHeightAt(v.root.position.x, v.root.position.z));
    v.root.position.y = groundY;

    // Wheel rotation & gentle engine/suspension lean
    const wheelDelta = (v.speedMs / 0.45) * dt;
    for (const w of v.wheels) {
      w.rotation.x += wheelDelta;
    }
    if (v.reel) {
      v.reel.rotation.x += dt * (Math.abs(v.speedMs) > 0.4 ? 8.5 : 2.2);
    }
    v.visual.rotation.z = THREE.MathUtils.damp(v.visual.rotation.z, -ix * (v.speedMs / 16) * 0.06, 8, dt);

    // Sync player reference position
    this.playerPos.copy(v.root.position);

    // Articulated trailer following if attached
    if (v.record.attachedTrailerId) {
      const tr = this.liveVehicles.find((t) => t.record.id === v.record.attachedTrailerId);
      if (tr) {
        const hitchX = v.root.position.x - Math.sin(yaw) * v.hitchBackOffset;
        const hitchZ = v.root.position.z - Math.cos(yaw) * v.hitchBackOffset;
        const dx = hitchX - tr.root.position.x;
        const dz = hitchZ - tr.root.position.z;
        const trYaw = Math.atan2(dx, dz);
        tr.root.rotation.y = trYaw;
        const linkDist = tr.hitchFrontOffset + 0.4;
        tr.root.position.x = hitchX - Math.sin(trYaw) * linkDist;
        tr.root.position.z = hitchZ - Math.cos(trYaw) * linkDist;
        tr.root.position.y = Math.max(-0.28, walkableHeightAt(tr.root.position.x, tr.root.position.z));
        for (const w of tr.wheels) {
          w.rotation.x += wheelDelta;
        }
      }
    }

    // Combine Harvester automatic ready crop harvesting
    if (cat.canHarvest) {
      const headerX = v.root.position.x + Math.sin(yaw) * 2.2;
      const headerZ = v.root.position.z + Math.cos(yaw) * 2.2;
      for (const plot of this.cropPlots) {
        if (plot.record.stage === 'ready' && plot.record.crop) {
          const dist = Math.hypot(headerX - plot.worldPos.x, headerZ - plot.worldPos.z);
          if (dist <= 3.1) {
            const cropType = plot.record.crop;
            const cropInfo = CROP_CATALOG[cropType];
            this.inventory[cropType] += 3; // Combine bonus yield (+3 vs +2 by hand)
            plot.record.crop = null;
            plot.record.stage = 'empty';
            plot.record.watered = false;
            plot.record.progress = 0;
            syncCropPlotVisual(plot);
            this.audio.playInteractSound('crop');
            this.callbacks.onInteractMessage({
              id: `harvester_${plot.record.id}_${Date.now()}`,
              title: `Combined +3 ${cropInfo.label}`,
              subtitle: 'Combine Harvester Header',
              description: `Automated threshing stored +3 ${cropInfo.label.toLowerCase()} in your Barn Stock!`,
              soundType: 'crop',
              position: plot.worldPos,
              radius: 3,
              actionLabel: 'Drive',
            });
          }
        }
      }
    }
  }

  private resolveCollisionsForVehicle(
    x: number,
    z: number,
    radius: number,
    selfId: string
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    for (const c of this.colliders) {
      const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          rx += radius;
        }
      }
    }

    for (const other of this.liveVehicles) {
      if (other.record.id === selfId || other.record.attachedToId === selfId) continue;
      const minDist = radius + VEHICLE_CATALOG[other.record.kind].radius;
      const dx = rx - other.root.position.x;
      const dz = rz - other.root.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = minDist - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }
    return { x: rx, z: rz };
  }

  private updateAnimals(dt: number, t: number): void {
    for (const a of this.liveAnimals) {
      const cat = ANIMAL_CATALOG[a.record.species];
      const p = t + a.phase;

      // Advance produce generation if fed adult (boosted by Barn, Shelter & Coop)
      if (a.record.fed && !a.record.isBaby && a.record.produceType && !a.record.produceReady) {
        const barnMult = this.upgrades.barn === 2 ? 1.35 : this.upgrades.barn >= 3 ? 1.75 : 1.0;
        const shelterMult = this.builtStructures.animal_shelter ? 1.3 : 1.0;
        const coopMult =
          this.builtStructures.deluxe_coop &&
          (a.record.species === 'chicken' || a.record.species === 'duck')
            ? 1.5
            : 1.0;
        a.record.produceProgress = Math.min(
          100,
          a.record.produceProgress + dt * 4.5 * barnMult * shelterMult * coopMult
        );
        if (a.record.produceProgress >= 100) {
          a.record.produceReady = true;
        }
      }

      // Gentle wandering inside species pen radius
      a.wanderTimer -= dt;
      if (a.wanderTimer <= 0) {
        a.wanderTimer = 2.6 + ((a.phase * 1.7) % 3.5);
        const dxCenter = a.group.position.x - cat.penCenter.x;
        const dzCenter = a.group.position.z - cat.penCenter.z;
        if (Math.hypot(dxCenter, dzCenter) > cat.penRadius * 0.72) {
          a.wanderAngle = Math.atan2(-dxCenter, -dzCenter) + Math.sin(p) * 0.35;
        } else {
          a.wanderAngle += Math.sin(p * 1.9) * 1.4;
        }
      }

      const isMoving = (Math.sin(p * 0.7) > -0.2);
      if (isMoving) {
        const moveSpeed = a.record.species === 'chicken' || a.record.species === 'duck' ? 0.52 : 0.42;
        const nx = a.group.position.x + Math.sin(a.wanderAngle) * moveSpeed * dt;
        const nz = a.group.position.z + Math.cos(a.wanderAngle) * moveSpeed * dt;
        const distFromPen = Math.hypot(nx - cat.penCenter.x, nz - cat.penCenter.z);
        if (distFromPen <= cat.penRadius) {
          a.group.position.x = nx;
          a.group.position.z = nz;
        } else {
          a.wanderAngle += Math.PI * 0.75;
        }
        let yawDiff = a.wanderAngle - a.group.rotation.y;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        a.group.rotation.y += yawDiff * Math.min(1, 3.5 * dt);
      }
      a.group.position.y = Math.max(-0.28, groundHeightAt(a.group.position.x, a.group.position.z));

      if (a.record.species === 'cow' || a.record.species === 'buffalo' || a.record.species === 'goat' || a.record.species === 'sheep' || a.record.species === 'pig') {
        a.headPivot.rotation.x = 0.22 + Math.sin(p * 1.0) * 0.22;
      } else if (a.record.species === 'chicken' || a.record.species === 'duck') {
        a.headPivot.rotation.x = Math.max(0, Math.sin(p * 4.2)) * 0.52;
      } else if (a.record.species === 'dog') {
        a.headPivot.rotation.y = Math.sin(p * 1.6) * 0.22;
        if (a.tailPivot) a.tailPivot.rotation.z = Math.sin(p * 8.0) * 0.42;
      }
    }

    if (this.waterMesh) {
      this.waterMesh.position.y = -0.32 + Math.sin(t * 1.4) * 0.02;
    }
  }

  private updateCropPlots(dt: number): void {
    if (this.builtStructures.water_tank) {
      this.autoWaterAccum += dt;
      if (this.autoWaterAccum >= 2.5) {
        this.autoWaterAccum = 0;
        for (const plot of this.cropPlots) {
          if (
            plot.record.crop &&
            plot.record.stage !== 'empty' &&
            plot.record.stage !== 'ready' &&
            !plot.record.watered
          ) {
            plot.record.watered = true;
            syncCropPlotVisual(plot);
          }
        }
      }
    }

    for (const plot of this.cropPlots) {
      const rec = plot.record;
      if (!rec.crop || rec.stage === 'empty' || rec.stage === 'ready') continue;

      const info = CROP_CATALOG[rec.crop];
      const mult = rec.watered ? 2.0 : 0.75;
      rec.progress = Math.min(100, rec.progress + info.growthRatePerSec * mult * dt);

      if (rec.progress >= 100) {
        rec.stage = 'ready';
        syncCropPlotVisual(plot);
      } else if (rec.progress >= 42 && rec.stage === 'planted') {
        rec.stage = 'growing';
        syncCropPlotVisual(plot);
      }
    }
  }

  private updateOpenWorldAndMissions(dt: number, t: number): void {
    if (this.worldVisuals) {
      const sailSpeed = this.weather === 'breezy' ? 1.55 : this.weather === 'rain' ? 1.85 : 0.95;
      this.worldVisuals.windmillSails.rotation.z += dt * sailSpeed;

      // Dynamic rain particles around active position
      if (this.weather === 'rain') {
        this.worldVisuals.rainPoints.visible = true;
        this.worldVisuals.rainPoints.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
        const arr = this.worldVisuals.rainPositions;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] -= dt * 22;
          if (arr[i + 1] < 0) {
            arr[i + 1] = 22;
          }
        }
        (this.worldVisuals.rainPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

        this.rainWaterAccum += dt;
        if (this.rainWaterAccum >= 3.0) {
          this.rainWaterAccum = 0;
          for (const plot of this.cropPlots) {
            if (plot.record.crop && plot.record.stage !== 'empty' && plot.record.stage !== 'ready' && !plot.record.watered) {
              plot.record.watered = true;
              syncCropPlotVisual(plot);
            }
          }
        }
      } else {
        this.worldVisuals.rainPoints.visible = false;
      }
    }

    if (this.riverMesh) {
      this.riverMesh.position.y = -0.38 + Math.sin(t * 1.8) * 0.025;
    }

    // Gentle autonomous weather cycle
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const order: WeatherType[] = ['sunny', 'breezy', 'rain'];
      const next = order[(order.indexOf(this.weather) + 1) % order.length];
      this.setWeather(next);
    }

    // Region discovery check (skip while indoors)
    if (!this.isIndoors) {
      const region = detectRegionAt(this.playerPos.x, this.playerPos.z);
      this.currentRegion = region.id;
      this.currentRegionLabel = region.label;
      if (!this.discoveredRegions.has(region.id)) {
        this.discoveredRegions.add(region.id);
        this.audio.playInteractSound('coin');
        this.callbacks.onInteractMessage({
          id: `discover_${region.id}`,
          title: `Discovered ${region.label}!`,
          subtitle: `${this.discoveredRegions.size}/${WORLD_REGIONS.length} Regions`,
          description: region.description,
          soundType: 'coin',
          position: this.playerPos,
          radius: 3,
          actionLabel: 'Explore',
        });
      }
    }

    // Mission progress sync
    const hasUpgradeOrBuild =
      this.upgrades.farmhouse > 1 ||
      this.upgrades.barn > 1 ||
      this.upgrades.stable > 1 ||
      Object.values(this.builtStructures).some(Boolean);

    const progressMap: Record<string, number> = {
      m_chores: Math.min(2, this.choresProduceDone) + Math.min(2, this.choresWaterDone),
      m_village: this.discoveredRegions.has('willowbrook') ? 1 : 0,
      m_sales: Math.min(160, this.totalSalesEarned),
      m_build: hasUpgradeOrBuild ? 1 : 0,
      m_explore:
        (this.discoveredRegions.has('windmill') ? 1 : 0) +
        (this.discoveredRegions.has('pinecrest') ? 1 : 0),
      m_tycoon: Math.min(12, this.liveAnimals.length),
    };

    for (const m of this.missions) {
      if (progressMap[m.id] !== undefined) {
        m.progress = Math.min(m.target, progressMap[m.id]);
      }
      if (!m.completed && m.progress >= m.target) {
        m.completed = true;
        this.audio.playInteractSound('coin');
        this.callbacks.onInteractMessage({
          id: `mission_ready_${m.id}`,
          title: `Mission Ready: ${m.title}`,
          subtitle: `Reward +$${m.rewardMoney}`,
          description: 'Open Missions & Map (M) to claim your coin reward!',
          soundType: 'coin',
          position: this.playerPos,
          radius: 2,
          actionLabel: 'Claim',
        });
      }
    }
  }

  private updateCamera(dt: number): void {
    const activeVeh = this.activeVehicleId
      ? this.liveVehicles.find((v) => v.record.id === this.activeVehicleId)
      : null;
    const focus = activeVeh ? activeVeh.root.position : this.horseMounted ? this.horsePos : this.playerPos;
    const vehSpeedKmh = activeVeh ? Math.abs(activeVeh.speedMs * 3.6) : 0;
    const isHighSpeed = (this.horseMounted && this.horseSpeedKmh > 28) || vehSpeedKmh > 32;
    const targetFov = isHighSpeed ? 70 : this.isIndoors ? 58 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.isIndoors && this.activeDialogue && this.cameraMode === 'third-person') {
      // Frame Claire warmly above the bottom dialogue bar
      const toPlayerX = this.playerPos.x - this.wifePos.x;
      const toPlayerZ = this.playerPos.z - this.wifePos.z;
      const len = Math.max(0.01, Math.hypot(toPlayerX, toPlayerZ));
      const nx = toPlayerX / len;
      const nz = toPlayerZ / len;
      const desiredX = THREE.MathUtils.clamp(
        this.wifePos.x + nx * 1.95 - nz * 0.55,
        INTERIOR_ORIGIN.x - 5.9,
        INTERIOR_ORIGIN.x + 5.9
      );
      const desiredZ = THREE.MathUtils.clamp(
        this.wifePos.z + nz * 1.95 + nx * 0.55,
        INTERIOR_ORIGIN.z - 4.4,
        INTERIOR_ORIGIN.z + 4.4
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredX, 8, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 1.56, 8, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredZ, 8, dt);
      _camTarget.set(this.wifePos.x, 1.32, this.wifePos.z);
      this.camera.lookAt(_camTarget);
      return;
    }

    if (this.cameraMode === 'first-person') {
      const eyeX = focus.x;
      const eyeY = focus.y + (activeVeh ? 1.98 : this.horseMounted ? 2.28 : 1.58);
      const eyeZ = focus.z;
      this.camera.position.set(eyeX, eyeY, eyeZ);

      const lookDist = 10;
      _camTarget.set(
        eyeX - Math.sin(this.camYaw) * Math.cos(this.camPitch) * lookDist,
        eyeY - Math.sin(this.camPitch) * lookDist,
        eyeZ - Math.cos(this.camYaw) * Math.cos(this.camPitch) * lookDist
      );
      this.camera.lookAt(_camTarget);
    } else {
      const pivotX = focus.x;
      const pivotY = focus.y + (activeVeh ? 2.0 : this.horseMounted ? 1.85 : 1.42);
      const pivotZ = focus.z;

      const effectiveDist = this.isIndoors
        ? Math.min(this.camDistance, 3.15)
        : activeVeh
        ? this.camDistance + 2.4
        : this.horseMounted
        ? this.camDistance + 1.4
        : this.camDistance;
      const clampedPitch = this.isIndoors
        ? THREE.MathUtils.clamp(this.camPitch, -0.1, 0.55)
        : this.camPitch;
      const horizDist = Math.cos(clampedPitch) * effectiveDist;
      const vertDist = Math.sin(clampedPitch) * effectiveDist;

      let rawCamX = pivotX + Math.sin(this.camYaw) * horizDist;
      let rawCamZ = pivotZ + Math.cos(this.camYaw) * horizDist;
      let rawCamY: number;

      if (this.isIndoors) {
        rawCamX = THREE.MathUtils.clamp(rawCamX, INTERIOR_ORIGIN.x - 5.95, INTERIOR_ORIGIN.x + 5.95);
        rawCamZ = THREE.MathUtils.clamp(rawCamZ, INTERIOR_ORIGIN.z - 4.45, INTERIOR_ORIGIN.z + 4.45);
        rawCamY = THREE.MathUtils.clamp(pivotY + vertDist, 0.72, 3.25);
      } else {
        const minCamGround = groundHeightAt(rawCamX, rawCamZ) + 0.65;
        rawCamY = Math.max(minCamGround, pivotY + vertDist);
      }

      _desiredCam.set(rawCamX, rawCamY, rawCamZ);
      const dampLambda = dt >= 1 ? 100 : 12;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _desiredCam.x, dampLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _desiredCam.y, dampLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _desiredCam.z, dampLambda, dt);

      _camTarget.set(pivotX, pivotY + 0.12, pivotZ);
      this.camera.lookAt(_camTarget);
    }
  }

  private scanInteractables(): void {
    if (this.horseMounted || this.activeVehicleId || this.activeDialogue) {
      this.nearbyTarget = null;
      this.nearbyDynamicKind = null;
      return;
    }

    let closest: InteractableTarget | null = null;
    let dynamicKind:
      | { type: 'animal'; animalId: string }
      | { type: 'plot'; plotId: string }
      | { type: 'vehicle'; vehicleId: string }
      | null = null;
    let bestDist = Infinity;

    if (this.isIndoors) {
      const wifeDist = this.playerPos.distanceTo(this.wifePos);
      if (wifeDist <= 2.65) {
        bestDist = wifeDist;
        closest = {
          id: 'wife_claire',
          title: `${this.wifeMemory.name} (${this.wifeMemory.relationshipTier})`,
          subtitle: this.wifeMemory.activityLabel,
          description: this.wifeMemory.lastMoodNote,
          soundType: 'coin',
          position: this.wifePos,
          radius: 2.65,
          actionLabel: 'Talk to Claire',
          dynamic: true,
        };
      }
      for (const item of this.interior.interactables) {
        const dist = this.playerPos.distanceTo(item.position);
        if (dist <= item.radius && dist < bestDist) {
          bestDist = dist;
          closest = item;
        }
      }
      this.nearbyTarget = closest;
      this.nearbyDynamicKind = null;
      return;
    }

    for (const item of this.interactables) {
      const dist = this.playerPos.distanceTo(item.position);
      if (dist <= item.radius && dist < bestDist) {
        bestDist = dist;
        closest = item;
        dynamicKind = null;
      }
    }

    for (const a of this.liveAnimals) {
      const dist = this.playerPos.distanceTo(a.group.position);
      const radius = a.record.species === 'chicken' || a.record.species === 'duck' ? 2.5 : 2.9;
      if (dist <= radius && dist < bestDist) {
        bestDist = dist;
        const cat = ANIMAL_CATALOG[a.record.species];
        const actionLabel =
          a.record.produceReady && a.record.produceType
            ? a.record.produceType === 'milk'
              ? `Milk ${a.record.name}`
              : a.record.produceType === 'wool'
              ? `Shear ${a.record.name}`
              : `Collect Eggs`
            : !a.record.fed
            ? `Feed ${a.record.name}`
            : `Greet ${a.record.name}`;
        closest = {
          id: a.record.id,
          title: a.record.name,
          subtitle: cat.label,
          description: '',
          soundType: cat.soundType,
          position: a.group.position,
          radius,
          actionLabel,
          dynamic: true,
        };
        dynamicKind = { type: 'animal', animalId: a.record.id };
      }
    }

    for (const plot of this.cropPlots) {
      const dist = this.playerPos.distanceTo(plot.worldPos);
      const radius = 2.6;
      if (dist <= radius && dist < bestDist) {
        bestDist = dist;
        const seedInfo = CROP_CATALOG[this.selectedSeed];
        let actionLabel = `Plant ${seedInfo.label} ($${seedInfo.seedCost})`;
        if (plot.record.stage === 'ready' && plot.record.crop) {
          actionLabel = `Harvest ${CROP_CATALOG[plot.record.crop].label}`;
        } else if (plot.record.crop && !plot.record.watered) {
          actionLabel = `Water ${CROP_CATALOG[plot.record.crop].label}`;
        } else if (plot.record.crop) {
          actionLabel = `${CROP_CATALOG[plot.record.crop].label} (${Math.round(plot.record.progress)}%)`;
        }
        closest = {
          id: plot.record.id,
          title: `Field Plot #${plot.record.index + 1}`,
          subtitle: 'Crop Field',
          description: '',
          soundType: 'crop',
          position: plot.worldPos,
          radius,
          actionLabel,
          dynamic: true,
        };
        dynamicKind = { type: 'plot', plotId: plot.record.id };
      }
    }

    for (const v of this.liveVehicles) {
      const cat = VEHICLE_CATALOG[v.record.kind];
      const radius = cat.radius + 1.9;
      const dist = this.playerPos.distanceTo(v.root.position);
      if (dist <= radius && dist < bestDist) {
        bestDist = dist;
        closest = {
          id: v.record.id,
          title: v.record.name,
          subtitle: cat.label,
          description: cat.description,
          soundType: 'truck',
          position: v.root.position,
          radius,
          actionLabel: cat.canDrive ? `Drive ${v.record.name}` : `Inspect ${v.record.name}`,
          dynamic: true,
        };
        dynamicKind = { type: 'vehicle', vehicleId: v.record.id };
      }
    }

    this.nearbyTarget = closest;
    this.nearbyDynamicKind = dynamicKind;
  }

  private emitHud(): void {
    const h = Math.floor(this.timeOfDayHours);
    const m = Math.floor((this.timeOfDayHours - h) * 60);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const timeFormatted = `${h12}:${String(m).padStart(2, '0')} ${ampm}`;

    const wantsSprint =
      Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']) || this.mobileInput.sprint;

    const activeVeh = this.activeVehicleId
      ? this.liveVehicles.find((v) => v.record.id === this.activeVehicleId)
      : null;

    const dyn = this.nearbyDynamicKind;
    const nearbyAnimalInst =
      !this.horseMounted &&
      !this.activeVehicleId &&
      dyn?.type === 'animal'
        ? this.liveAnimals.find((a) => a.record.id === dyn.animalId)
        : null;

    this.callbacks.onHudUpdate({
      health: this.health,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      money: this.money,
      day: this.dayCount,
      timeFormatted,
      cameraMode: this.cameraMode,
      isSprinting: wantsSprint && (this.horseMounted ? this.horseStamina > 2 : this.stamina > 2),
      isGrounded: this.horseMounted ? this.horseGrounded : this.isGrounded,
      isIndoors: this.isIndoors,
      nearbyPrompt: activeVeh
        ? { id: 'exit_vehicle', title: activeVeh.record.name, actionLabel: 'Exit Vehicle' }
        : this.horseMounted
        ? { id: 'dismount', title: 'Chestnut', actionLabel: 'Dismount' }
        : this.nearbyTarget
        ? {
            id: this.nearbyTarget.id,
            title: this.nearbyTarget.title,
            actionLabel: this.nearbyTarget.actionLabel,
          }
        : null,
      nearbyAnimal: nearbyAnimalInst ? { ...nearbyAnimalInst.record } : null,
      wife: {
        ...this.wifeMemory,
        topicsDiscussed: [...this.wifeMemory.topicsDiscussed],
      },
      dialogue: this.activeDialogue ? { ...this.activeDialogue, choices: [...this.activeDialogue.choices] } : null,
      horse: {
        name: 'Chestnut',
        mounted: this.horseMounted,
        following: this.horseFollowing,
        health: Math.round(this.horseHealth),
        stamina: Math.round(this.horseStamina),
        maxStamina: this.horseMaxStamina,
        hunger: Math.round(this.horseHunger),
        thirst: Math.round(this.horseThirst),
        speedKmh: this.horseSpeedKmh,
      },
      driving: activeVeh
        ? {
            activeVehicleId: activeVeh.record.id,
            vehicleName: activeVeh.record.name,
            kind: activeVeh.record.kind,
            speedKmh: Math.round(Math.abs(activeVeh.speedMs * 3.6)),
            fuel: Math.round(activeVeh.record.fuel),
            hasTrailer: Boolean(activeVeh.record.attachedTrailerId),
            canToggleTrailer: VEHICLE_CATALOG[activeVeh.record.kind].canTow,
            canHarvestCrops: VEHICLE_CATALOG[activeVeh.record.kind].canHarvest,
          }
        : {
            activeVehicleId: null,
            vehicleName: '',
            kind: null,
            speedKmh: 0,
            fuel: 100,
            hasTrailer: false,
            canToggleTrailer: false,
            canHarvestCrops: false,
          },
      vehicles: this.liveVehicles.map((v) => ({ ...v.record })),
      selectedSeed: this.selectedSeed,
      inventory: { ...this.inventory },
      animals: this.liveAnimals.map((a) => ({ ...a.record })),
      plots: this.cropPlots.map((p) => ({ ...p.record })),
      construction: {
        upgrades: { ...this.upgrades },
        built: { ...this.builtStructures },
        marketBonus: { ...this.marketBonus },
      },
      openWorld: {
        currentRegion: this.currentRegion,
        currentRegionLabel: this.currentRegionLabel,
        discoveredRegions: Array.from(this.discoveredRegions),
        weather: this.weather,
        missions: this.missions.map((m) => ({ ...m })),
        totalSalesEarned: this.totalSalesEarned,
      },
      playerX: Math.round(this.playerPos.x),
      playerZ: Math.round(this.playerPos.z),
      pointerLocked: this.pointerLocked,
    });
  }

  public saveGame(manual = false): void {
    try {
      const payload = {
        version: 2,
        money: this.money,
        dayCount: this.dayCount,
        timeOfDayHours: this.timeOfDayHours,
        health: this.health,
        stamina: this.stamina,
        maxStamina: this.maxStamina,
        selectedSeed: this.selectedSeed,
        inventory: this.inventory,
        upgrades: this.upgrades,
        builtStructures: this.builtStructures,
        weather: this.weather,
        discoveredRegions: Array.from(this.discoveredRegions),
        missions: this.missions,
        choresProduceDone: this.choresProduceDone,
        choresWaterDone: this.choresWaterDone,
        totalSalesEarned: this.totalSalesEarned,
        horse: {
          health: this.horseHealth,
          stamina: this.horseStamina,
          maxStamina: this.horseMaxStamina,
          hunger: this.horseHunger,
          thirst: this.horseThirst,
        },
        wifeMemory: this.wifeMemory,
        plots: this.cropPlots.map((p) => p.record),
        animals: this.liveAnimals.map((a) => a.record),
        vehicles: this.liveVehicles.map((v) => v.record),
      };
      window.localStorage.setItem('ranch_life_sim_save_v1', JSON.stringify(payload));
      if (manual) {
        this.audio.playInteractSound('coin');
        this.callbacks.onInteractMessage({
          id: 'manual_save_ok',
          title: 'Ranch Progress Saved',
          subtitle: `Day ${this.dayCount} · $${this.money}`,
          description: 'Your ranch, animals, crops, vehicles, and Claire’s memories are saved locally.',
          soundType: 'coin',
          position: this.playerPos,
          radius: 2,
          actionLabel: 'OK',
        });
      }
    } catch {
      // Ignore storage quota / restricted iframe storage errors cleanly
    }
  }

  private loadSavedGame(): void {
    try {
      const raw = window.localStorage.getItem('ranch_life_sim_save_v1');
      if (!raw) return;
      const data = JSON.parse(raw) as {
        money?: number;
        dayCount?: number;
        timeOfDayHours?: number;
        health?: number;
        stamina?: number;
        maxStamina?: number;
        selectedSeed?: CropType;
        inventory?: InventoryState;
        upgrades?: Record<BuildingUpgradeId, number>;
        builtStructures?: Record<ConstructableStructureId, boolean>;
        weather?: WeatherType;
        discoveredRegions?: WorldRegionId[];
        missions?: MissionRecord[];
        choresProduceDone?: number;
        choresWaterDone?: number;
        totalSalesEarned?: number;
        horse?: {
          health: number;
          stamina: number;
          maxStamina: number;
          hunger: number;
          thirst: number;
        };
        wifeMemory?: WifeMemoryState;
        plots?: CropPlotRecord[];
        animals?: AnimalRecord[];
        vehicles?: VehicleRecord[];
      };

      if (typeof data.money === 'number') this.money = data.money;
      if (typeof data.dayCount === 'number') this.dayCount = data.dayCount;
      if (typeof data.timeOfDayHours === 'number') this.timeOfDayHours = data.timeOfDayHours;
      if (typeof data.health === 'number') this.health = data.health;
      if (typeof data.maxStamina === 'number') this.maxStamina = data.maxStamina;
      if (typeof data.stamina === 'number') this.stamina = Math.min(this.maxStamina, data.stamina);
      if (data.selectedSeed) this.selectedSeed = data.selectedSeed;
      if (data.inventory) Object.assign(this.inventory, data.inventory);
      if (typeof data.choresProduceDone === 'number') this.choresProduceDone = data.choresProduceDone;
      if (typeof data.choresWaterDone === 'number') this.choresWaterDone = data.choresWaterDone;
      if (typeof data.totalSalesEarned === 'number') this.totalSalesEarned = data.totalSalesEarned;

      if (data.upgrades) {
        (['farmhouse', 'barn', 'stable'] as BuildingUpgradeId[]).forEach((bid) => {
          const targetLv = data.upgrades?.[bid] ?? 1;
          this.upgrades[bid] = targetLv;
          for (let lv = 2; lv <= targetLv; lv++) {
            applyBuildingUpgradeVisual(this.scene, bid, lv, this.maxAnisotropy, this.disposables);
          }
        });
      }

      if (data.builtStructures) {
        (Object.keys(this.builtStructures) as ConstructableStructureId[]).forEach((sid) => {
          if (data.builtStructures?.[sid]) {
            this.builtStructures[sid] = true;
            const res = spawnConstructedStructure(
              this.scene,
              sid,
              this.maxAnisotropy,
              this.disposables,
              this.colliders,
              this.interactables
            );
            if (res.newPlots && res.newPlots.length > 0) {
              this.cropPlots.push(...res.newPlots);
            }
          }
        });
      }

      if (data.plots) {
        for (const savedPlot of data.plots) {
          const live = this.cropPlots.find((p) => p.record.id === savedPlot.id);
          if (live) {
            Object.assign(live.record, savedPlot);
            syncCropPlotVisual(live);
          }
        }
      }

      if (data.animals && data.animals.length > 0) {
        for (const existing of this.liveAnimals) {
          this.scene.remove(existing.group);
        }
        this.liveAnimals = [];
        for (const aRec of data.animals) {
          const inst = spawnBoughtOrBredAnimal(
            this.scene,
            aRec.species,
            aRec.name,
            aRec.isBaby,
            this.disposables
          );
          Object.assign(inst.record, aRec);
          this.liveAnimals.push(inst);
        }
      }

      if (data.vehicles) {
        for (const vRec of data.vehicles) {
          const existing = this.liveVehicles.find((v) => v.record.id === vRec.id);
          if (existing) {
            existing.record.fuel = vRec.fuel;
          } else {
            const extraCount = this.liveVehicles.filter((v) => v.record.kind === vRec.kind).length;
            const spawned = spawnVehicle(
              this.scene,
              vRec.kind,
              vRec.name,
              this.disposables,
              false,
              extraCount
            );
            spawned.record.id = vRec.id;
            spawned.record.fuel = vRec.fuel;
            this.liveVehicles.push(spawned);
          }
        }
      }

      if (data.weather) {
        this.weather = data.weather;
        if (this.worldVisuals) {
          this.worldVisuals.rainPoints.visible = this.weather === 'rain';
        }
      }
      if (data.discoveredRegions) {
        this.discoveredRegions = new Set(data.discoveredRegions);
      }
      if (data.missions && data.missions.length > 0) {
        this.missions = data.missions;
      }
      if (data.horse) {
        this.horseHealth = data.horse.health;
        this.horseMaxStamina = data.horse.maxStamina;
        this.horseStamina = data.horse.stamina;
        this.horseHunger = data.horse.hunger;
        this.horseThirst = data.horse.thirst;
      }
      if (data.wifeMemory) {
        this.wifeMemory = {
          ...createInitialWifeMemory(),
          ...data.wifeMemory,
        };
      }
    } catch {
      // Ignore corrupt save data
    }
  }

  public resetSave(): void {
    try {
      window.localStorage.removeItem('ranch_life_sim_save_v1');
      window.location.reload();
    } catch {
      // Ignore
    }
  }

  public dispose(): void {
    this.saveGame(false);
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
      this.renderer.domElement.removeEventListener('wheel', this.onWheel);
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.remove();
    }

    this.audio.dispose();
    this.pmremTex?.dispose();
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
    this.renderer?.dispose();
  }
}
