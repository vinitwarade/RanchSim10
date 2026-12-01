import type * as THREE from 'three';

export type CameraMode = 'third-person' | 'first-person';
export type ControlPreference = 'auto' | 'pc' | 'mobile';

export type AnimalSpecies =
  | 'cow'
  | 'buffalo'
  | 'goat'
  | 'sheep'
  | 'chicken'
  | 'duck'
  | 'pig'
  | 'dog';

export type CropType = 'wheat' | 'corn' | 'grass' | 'vegetables';

export type CropStage = 'empty' | 'planted' | 'growing' | 'ready';

export interface AnimalRecord {
  id: string;
  name: string;
  species: AnimalSpecies;
  isBaby: boolean;
  fed: boolean;
  produceType: 'milk' | 'eggs' | 'wool' | null;
  produceReady: boolean;
  produceProgress: number; // 0..100
  sellPrice: number;
}

export interface CropPlotRecord {
  id: string;
  index: number;
  crop: CropType | null;
  stage: CropStage;
  watered: boolean;
  progress: number; // 0..100
}

export interface InventoryState {
  milk: number;
  eggs: number;
  wool: number;
  wheat: number;
  corn: number;
  grass: number;
  vegetables: number;
}

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InteractableTarget {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  soundType: 'horse' | 'cow' | 'chicken' | 'dog' | 'truck' | 'wood' | 'crop' | 'coin';
  position: THREE.Vector3;
  radius: number;
  actionLabel: string;
  dynamic?: boolean;
}

export interface HorseHudState {
  name: string;
  mounted: boolean;
  following: boolean;
  health: number;
  stamina: number;
  maxStamina: number;
  hunger: number;
  thirst: number;
  speedKmh: number;
}

export type VehicleKind = 'pickup' | 'tractor' | 'harvester' | 'trailer';

export interface VehicleRecord {
  id: string;
  kind: VehicleKind;
  name: string;
  buyPrice: number;
  maxSpeedKmh: number;
  fuel: number; // 0..100
  attachedTrailerId: string | null;
  attachedToId: string | null;
}

export interface DrivingHudState {
  activeVehicleId: string | null;
  vehicleName: string;
  kind: VehicleKind | null;
  speedKmh: number;
  fuel: number;
  hasTrailer: boolean;
  canToggleTrailer: boolean;
  canHarvestCrops: boolean;
}

export type BuildingUpgradeId = 'farmhouse' | 'barn' | 'stable';

export type ConstructableStructureId =
  | 'animal_shelter'
  | 'deluxe_coop'
  | 'storage_shed'
  | 'water_tank'
  | 'pasture_fence'
  | 'expanded_fields';

export interface MarketDemandBonus {
  itemKey: keyof InventoryState;
  label: string;
  multiplier: number;
}

export interface RanchConstructionState {
  upgrades: Record<BuildingUpgradeId, number>;
  built: Record<ConstructableStructureId, boolean>;
  marketBonus: MarketDemandBonus;
}

export type WeatherType = 'sunny' | 'breezy' | 'rain';

export type WorldRegionId =
  | 'ranch'
  | 'pond'
  | 'river_bridge'
  | 'willowbrook'
  | 'windmill'
  | 'pinecrest';

export interface MissionRecord {
  id: string;
  title: string;
  giver: string;
  description: string;
  progress: number;
  target: number;
  rewardMoney: number;
  rewardGrass?: number;
  completed: boolean;
  claimed: boolean;
}

export interface OpenWorldState {
  currentRegion: WorldRegionId;
  currentRegionLabel: string;
  discoveredRegions: WorldRegionId[];
  weather: WeatherType;
  missions: MissionRecord[];
  totalSalesEarned: number;
}

export type WifeActivity = 'cooking' | 'cleaning' | 'relaxing' | 'supper' | 'resting';

export interface WifeMemoryState {
  name: string;
  activity: WifeActivity;
  activityLabel: string;
  affection: number;
  relationshipTier: 'Warm Spouse' | 'Close Partners' | 'Deeply Devoted';
  conversationsCount: number;
  greetedToday: boolean;
  fedMealToday: boolean;
  topicsDiscussed: string[];
  giftsGiven: number;
  lastMoodNote: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  disabled?: boolean;
}

export interface DialogueSession {
  speaker: string;
  relationshipTier: string;
  affection: number;
  activityLabel: string;
  text: string;
  choices: DialogueChoice[];
}

export interface HudSnapshot {
  health: number;
  stamina: number;
  maxStamina: number;
  money: number;
  day: number;
  timeFormatted: string;
  cameraMode: CameraMode;
  isSprinting: boolean;
  isGrounded: boolean;
  isIndoors: boolean;
  nearbyPrompt: {
    id: string;
    title: string;
    actionLabel: string;
  } | null;
  nearbyAnimal: AnimalRecord | null;
  wife: WifeMemoryState;
  dialogue: DialogueSession | null;
  horse: HorseHudState;
  driving: DrivingHudState;
  vehicles: VehicleRecord[];
  selectedSeed: CropType;
  inventory: InventoryState;
  animals: AnimalRecord[];
  plots: CropPlotRecord[];
  construction: RanchConstructionState;
  openWorld: OpenWorldState;
  playerX: number;
  playerZ: number;
  pointerLocked: boolean;
}

export interface MobileInputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
}
