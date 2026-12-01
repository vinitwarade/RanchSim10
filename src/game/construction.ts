import * as THREE from 'three';
import { buildExpandedFarmingPlots, type LiveCropPlot } from './farming';
import { groundHeightAt } from './terrain';
import { createRoofShingleTexture, createWoodPlankTexture } from './textures';
import type {
  BoxCollider,
  BuildingUpgradeId,
  ConstructableStructureId,
  InteractableTarget,
  MarketDemandBonus,
} from './types';

export interface BuildingUpgradeInfo {
  id: BuildingUpgradeId;
  label: string;
  maxLevel: number;
  lv2Cost: number;
  lv3Cost: number;
  lv2Summary: string;
  lv3Summary: string;
}

export const UPGRADE_CATALOG: Record<BuildingUpgradeId, BuildingUpgradeInfo> = {
  farmhouse: {
    id: 'farmhouse',
    label: "Grandpa's Farmhouse",
    maxLevel: 3,
    lv2Cost: 220,
    lv3Cost: 420,
    lv2Summary: 'Adds sunlit dormer & lanterns · Max Stamina 125 & +25% regen',
    lv3Summary: 'Adds timber hearth & upper gable · Max Stamina 150 & +50% regen',
  },
  barn: {
    id: 'barn',
    label: 'Red Timber Barn',
    maxLevel: 3,
    lv2Cost: 260,
    lv3Cost: 480,
    lv2Summary: 'Adds milking parlor wing · +35% livestock produce speed',
    lv3Summary: 'Adds twin silo & cupola · +75% produce speed & +15% animal sell value',
  },
  stable: {
    id: 'stable',
    label: 'Horse Stable',
    maxLevel: 3,
    lv2Cost: 200,
    lv3Cost: 380,
    lv2Summary: 'Adds paddock awning & tack rack · Chestnut Max Stamina 125',
    lv3Summary: 'Adds ranch arch & weathervane · Chestnut Max Stamina 150 & +15% gallop',
  },
};

export interface StructureInfo {
  id: ConstructableStructureId;
  label: string;
  cost: number;
  effectSummary: string;
  description: string;
}

export const STRUCTURE_CATALOG: Record<ConstructableStructureId, StructureInfo> = {
  animal_shelter: {
    id: 'animal_shelter',
    label: 'Animal Shelter',
    cost: 240,
    effectSummary: '+30% Livestock Produce Rate',
    description: 'Shaded red-and-white pasture shelter with stone footings and feed manger.',
  },
  deluxe_coop: {
    id: 'deluxe_coop',
    label: 'Deluxe Chicken Coop',
    cost: 180,
    effectSummary: '+50% Egg Speed + Bonus Hen',
    description: 'Raised timber coop with nesting boxes, ramp, and fenced poultry run.',
  },
  storage_shed: {
    id: 'storage_shed',
    label: 'Storage Granary',
    cost: 280,
    effectSummary: '+20% All Market Sell Prices',
    description: 'Timber warehouse with loading dock & grain crates for bulk market sales.',
  },
  water_tank: {
    id: 'water_tank',
    label: 'Elevated Water Tank',
    cost: 210,
    effectSummary: 'Auto-Irrigates Crops & Free Horse Water',
    description: 'Elevated wooden tower tank with irrigation spout beside the south fields.',
  },
  pasture_fence: {
    id: 'pasture_fence',
    label: 'South Pasture Fence',
    cost: 160,
    effectSummary: '+10% Livestock Sale Value',
    description: 'White ranch fencing enclosure with timber gate and grazing trough.',
  },
  expanded_fields: {
    id: 'expanded_fields',
    label: '8-Plot Field Expansion',
    cost: 250,
    effectSummary: '+8 New Crop Plots (16 Total)',
    description: 'Clears and borders 8 additional fertile crop plots ready for hand or combine work.',
  },
};

export const MARKET_DEMAND_POOL: MarketDemandBonus[] = [
  { itemKey: 'milk', label: 'Fresh Milk', multiplier: 1.35 },
  { itemKey: 'corn', label: 'Sweet Corn', multiplier: 1.35 },
  { itemKey: 'eggs', label: 'Farm Eggs', multiplier: 1.35 },
  { itemKey: 'wheat', label: 'Wheat', multiplier: 1.35 },
  { itemKey: 'wool', label: 'Sheared Wool', multiplier: 1.35 },
  { itemKey: 'vegetables', label: 'Vegetables', multiplier: 1.35 },
];

export function buildBlueprintBench(
  scene: THREE.Scene,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
  colliders: BoxCollider[],
  interactables: InteractableTarget[]
): void {
  const bx = -7.2;
  const bz = -5.6;
  const by = groundHeightAt(bx, bz);

  const woodTex = createWoodPlankTexture('#8c5a32', '#523117', maxAnisotropy, 1, 1);
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.84 });
  const paperMat = new THREE.MeshStandardMaterial({ color: '#e9f2fb', roughness: 0.55 });
  const blueprintMat = new THREE.MeshStandardMaterial({ color: '#2b6cb0', roughness: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#b84434', roughness: 0.72 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f7f5ee', roughness: 0.72 });
  disposables.push(woodTex, woodMat, paperMat, blueprintMat, roofMat, whiteMat);

  const bench = new THREE.Group();
  bench.position.set(bx, by, bz);
  bench.rotation.y = 0.25;

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    bench.add(m);
    disposables.push(g);
    return m;
  };

  // Bench legs + table top + overhead sign awning
  for (const lx of [-0.75, 0.75]) {
    for (const lz of [-0.4, 0.4]) {
      addBox(0.12, 0.9, 0.12, lx, 0.45, lz, woodMat);
    }
  }
  addBox(1.85, 0.12, 1.05, 0, 0.92, 0, woodMat);
  // Blueprint scroll & rolled tube
  const sheet = addBox(1.05, 0.03, 0.68, -0.15, 0.99, 0, blueprintMat);
  sheet.rotation.y = 0.08;
  addBox(0.95, 0.015, 0.58, -0.15, 1.01, 0, paperMat);
  const rollGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.65, 10);
  rollGeo.rotateZ(Math.PI / 2);
  const roll = new THREE.Mesh(rollGeo, paperMat);
  roll.position.set(0.55, 1.04, 0.1);
  roll.rotation.y = 0.4;
  bench.add(roll);
  disposables.push(rollGeo);

  // Small awning posts + gable roof
  addBox(0.1, 1.4, 0.1, -0.82, 1.6, -0.42, whiteMat);
  addBox(0.1, 1.4, 0.1, 0.82, 1.6, -0.42, whiteMat);
  const awning = addBox(2.05, 0.12, 1.25, 0, 2.28, -0.05, roofMat);
  awning.rotation.x = 0.16;

  scene.add(bench);
  colliders.push({
    id: 'blueprint_bench',
    minX: bx - 1.05,
    maxX: bx + 1.05,
    minZ: bz - 0.65,
    maxZ: bz + 0.65,
  });

  interactables.push({
    id: 'blueprint_bench',
    title: 'Ranch Blueprint Bench',
    subtitle: 'Construction & Upgrades',
    description:
      'Build animal shelters, water tanks, storage sheds, and upgrade your farmhouse, barn, and stable.',
    soundType: 'wood',
    position: new THREE.Vector3(bx, by, bz + 0.9),
    radius: 3.2,
    actionLabel: 'Open Construction',
    dynamic: true,
  });
}

export function applyBuildingUpgradeVisual(
  scene: THREE.Scene,
  id: BuildingUpgradeId,
  newLevel: number,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): void {
  const barnTex = createWoodPlankTexture('#cf3a2c', '#7a1f16', maxAnisotropy, 2, 2);
  const creamTex = createWoodPlankTexture('#fcf4e1', '#d6c4a3', maxAnisotropy, 2, 2);
  const shingleTex = createRoofShingleTexture('#b84434', '#5c1f16', maxAnisotropy);
  const slateTex = createRoofShingleTexture('#4b5259', '#24282c', maxAnisotropy);

  const barnMat = new THREE.MeshStandardMaterial({ map: barnTex, roughness: 0.82 });
  const creamMat = new THREE.MeshStandardMaterial({ map: creamTex, roughness: 0.84 });
  const redRoofMat = new THREE.MeshStandardMaterial({ map: shingleTex, roughness: 0.74 });
  const slateRoofMat = new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.68 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#fbf9f3', roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#948b7e', roughness: 0.92 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#c4cdd6', roughness: 0.25, metalness: 0.82 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#ffe69a',
    emissive: '#ffb84d',
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#6b4223', roughness: 0.85 });

  disposables.push(
    barnTex,
    creamTex,
    shingleTex,
    slateTex,
    barnMat,
    creamMat,
    redRoofMat,
    slateRoofMat,
    whiteMat,
    stoneMat,
    metalMat,
    lanternMat,
    darkWoodMat
  );

  const g = new THREE.Group();
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    disposables.push(geo);
    return mesh;
  };

  if (id === 'farmhouse') {
    const fx = -15;
    const fz = -13;
    g.position.set(fx, groundHeightAt(fx, fz), fz);

    if (newLevel === 2) {
      // Sunlit Front Dormer + Porch Lanterns
      addBox(2.4, 1.35, 2.2, 0, 4.95, 1.9, creamMat);
      addBox(2.7, 0.22, 2.5, 0, 5.7, 1.9, redRoofMat);
      addBox(1.1, 0.8, 0.12, 0, 5.05, 3.02, lanternMat);
      addBox(0.24, 0.34, 0.24, -1.6, 2.75, 5.4, lanternMat);
      addBox(0.24, 0.34, 0.24, 1.6, 2.75, 5.4, lanternMat);
    } else if (newLevel === 3) {
      // Side Stone Hearth & Timber Sunroom Wing
      addBox(2.4, 0.45, 3.8, -5.2, 0.22, 0, stoneMat);
      addBox(2.2, 2.8, 3.5, -5.2, 1.8, 0, creamMat);
      const wingRoof = addBox(2.6, 0.22, 4.0, -5.2, 3.3, 0, redRoofMat);
      wingRoof.rotation.z = 0.22;
      addBox(0.95, 1.8, 0.95, -5.9, 4.1, -0.8, stoneMat);
      addBox(0.2, 1.0, 1.4, -6.32, 1.9, 0, lanternMat);
    }
  } else if (id === 'barn') {
    const bx = 17;
    const bz = -15;
    g.position.set(bx, groundHeightAt(bx, bz), bz);

    if (newLevel === 2) {
      // Milking Parlor Side Wing on West side of Barn
      addBox(3.4, 0.45, 7.6, -6.2, 0.22, -1.4, stoneMat);
      addBox(3.1, 2.9, 7.2, -6.2, 1.85, -1.4, barnMat);
      const wingRoof = addBox(3.6, 0.2, 7.8, -6.2, 3.45, -1.4, slateRoofMat);
      wingRoof.rotation.z = 0.24;
      addBox(0.18, 2.9, 0.18, -7.75, 1.85, 2.15, whiteMat);
      addBox(0.18, 2.9, 0.18, -7.75, 1.85, -4.95, whiteMat);
    } else if (newLevel === 3) {
      // Rooftop Cupola + Twin Metal Silo
      addBox(1.8, 1.4, 1.8, 0, 8.2, 0, whiteMat);
      const cupCapGeo = new THREE.ConeGeometry(1.45, 1.1, 4);
      cupCapGeo.rotateY(Math.PI / 4);
      const cupCap = new THREE.Mesh(cupCapGeo, slateRoofMat);
      cupCap.position.set(0, 9.45, 0);
      cupCap.castShadow = true;
      g.add(cupCap);
      disposables.push(cupCapGeo);

      const silo2Geo = new THREE.CylinderGeometry(1.75, 1.75, 8.2, 14);
      const silo2 = new THREE.Mesh(silo2Geo, barnMat);
      silo2.position.set(6.8, 4.1, 2.4);
      silo2.castShadow = true;
      const bandGeo = new THREE.CylinderGeometry(1.82, 1.82, 0.4, 14);
      const band = new THREE.Mesh(bandGeo, whiteMat);
      band.position.set(6.8, 6.8, 2.4);
      const domeGeo = new THREE.SphereGeometry(1.8, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const dome = new THREE.Mesh(domeGeo, metalMat);
      dome.position.set(6.8, 8.2, 2.4);
      dome.castShadow = true;
      g.add(silo2, band, dome);
      disposables.push(silo2Geo, bandGeo, domeGeo);
    }
  } else if (id === 'stable') {
    const sx = -19;
    const sz = 15;
    g.position.set(sx, groundHeightAt(sx, sz), sz);

    if (newLevel === 2) {
      // Front Paddock Awning + Saddle Tack Rack
      const awning = addBox(9.2, 0.18, 2.4, 0, 3.05, 3.6, redRoofMat);
      awning.rotation.x = 0.16;
      addBox(0.22, 2.8, 0.22, -3.9, 1.4, 4.5, whiteMat);
      addBox(0.22, 2.8, 0.22, 3.9, 1.4, 4.5, whiteMat);
      addBox(1.5, 0.85, 0.45, -3.1, 0.9, 3.2, darkWoodMat);
    } else if (newLevel === 3) {
      // Championship Ranch Archway & Brass Weathervane
      addBox(0.32, 3.8, 0.32, -2.1, 1.9, 5.2, whiteMat);
      addBox(0.32, 3.8, 0.32, 2.1, 1.9, 5.2, whiteMat);
      addBox(4.8, 0.45, 0.36, 0, 3.7, 5.2, barnMat);
      addBox(0.12, 1.1, 0.12, 0, 3.95, 0, metalMat);
      addBox(0.75, 0.12, 0.1, 0, 4.45, 0, metalMat);
    }
  }

  scene.add(g);
}

export function spawnConstructedStructure(
  scene: THREE.Scene,
  id: ConstructableStructureId,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
  colliders: BoxCollider[],
  interactables: InteractableTarget[]
): { newPlots?: LiveCropPlot[] } {
  if (id === 'expanded_fields') {
    const newPlots = buildExpandedFarmingPlots(scene, disposables);
    // Add wooden Field Expansion signpost at (-23.6, 29.4)
    const sx = -23.8;
    const sz = 29.4;
    const sy = groundHeightAt(sx, sz);
    const signGroup = new THREE.Group();
    signGroup.position.set(sx, sy, sz);
    const woodMat = new THREE.MeshStandardMaterial({ color: '#7b4e2b', roughness: 0.86 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f7f5ee', roughness: 0.72 });
    const postGeo = new THREE.BoxGeometry(0.16, 1.4, 0.16);
    const boardGeo = new THREE.BoxGeometry(0.12, 0.55, 1.25);
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.y = 0.7;
    post.castShadow = true;
    const board = new THREE.Mesh(boardGeo, whiteMat);
    board.position.y = 1.25;
    board.castShadow = true;
    signGroup.add(post, board);
    scene.add(signGroup);
    disposables.push(woodMat, whiteMat, postGeo, boardGeo);
    return { newPlots };
  }

  const barnTex = createWoodPlankTexture('#cf3a2c', '#7a1f16', maxAnisotropy, 2, 2);
  const creamTex = createWoodPlankTexture('#fcf4e1', '#d6c4a3', maxAnisotropy, 2, 2);
  const darkWoodTex = createWoodPlankTexture('#855835', '#4c2e16', maxAnisotropy, 2, 2);
  const whiteTex = createWoodPlankTexture('#f7f5ee', '#dbd6c8', maxAnisotropy, 1, 1);
  const shingleTex = createRoofShingleTexture('#b84434', '#5c1f16', maxAnisotropy);

  const barnMat = new THREE.MeshStandardMaterial({ map: barnTex, roughness: 0.82 });
  const creamMat = new THREE.MeshStandardMaterial({ map: creamTex, roughness: 0.84 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.86 });
  const whiteMat = new THREE.MeshStandardMaterial({ map: whiteTex, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ map: shingleTex, roughness: 0.74 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#948b7e', roughness: 0.92 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#aeb8c2', roughness: 0.3, metalness: 0.76 });
  const hayMat = new THREE.MeshStandardMaterial({ color: '#ebbf49', roughness: 0.92 });
  const waterMat = new THREE.MeshStandardMaterial({ color: '#33b5e5', roughness: 0.15 });

  disposables.push(
    barnTex,
    creamTex,
    darkWoodTex,
    whiteTex,
    shingleTex,
    barnMat,
    creamMat,
    darkWoodMat,
    whiteMat,
    roofMat,
    stoneMat,
    metalMat,
    hayMat,
    waterMat
  );

  const buildHelper = (parent: THREE.Group) => (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    disposables.push(geo);
    return m;
  };

  if (id === 'animal_shelter') {
    const x = 23;
    const z = -10.5;
    const y = groundHeightAt(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const addBox = buildHelper(group);

    addBox(6.8, 0.32, 4.6, 0, 0.16, 0, stoneMat);
    addBox(6.4, 2.5, 0.28, 0, 1.4, -2.0, barnMat);
    addBox(0.28, 2.5, 4.2, -3.05, 1.4, 0, barnMat);
    addBox(0.28, 2.5, 4.2, 3.05, 1.4, 0, barnMat);
    for (const px of [-3.05, 0, 3.05]) {
      addBox(0.22, 2.55, 0.22, px, 1.4, 2.0, whiteMat);
    }
    const roof = addBox(7.2, 0.22, 5.2, 0, 2.85, 0, roofMat);
    roof.rotation.x = 0.15;
    addBox(2.2, 0.55, 0.75, -1.4, 0.45, -1.2, darkWoodMat);
    addBox(2.0, 0.28, 0.55, -1.4, 0.78, -1.2, hayMat);

    scene.add(group);
    colliders.push({ id, minX: x - 3.5, maxX: x + 3.5, minZ: z - 2.4, maxZ: z + 2.4 });
    interactables.push({
      id,
      title: 'Animal Shelter',
      subtitle: 'Stage 6 Structure',
      description: 'Shaded timber pasture shelter boosting all livestock produce generation by +30%.',
      soundType: 'wood',
      position: new THREE.Vector3(x, y, z + 2.8),
      radius: 3.8,
      actionLabel: 'Inspect Shelter',
    });
  } else if (id === 'deluxe_coop') {
    const x = 9.5;
    const z = -17.5;
    const y = groundHeightAt(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const addBox = buildHelper(group);

    // Raised coop stilts + red house + nesting box + ramp
    for (const lx of [-1.45, 1.45]) {
      for (const lz of [-1.1, 1.1]) {
        addBox(0.18, 0.8, 0.18, lx, 0.4, lz, darkWoodMat);
      }
    }
    addBox(3.4, 1.75, 2.6, 0, 1.55, 0, barnMat);
    addBox(2.4, 0.9, 0.85, 0, 1.15, -1.65, whiteMat);
    const roof = addBox(3.8, 0.2, 3.1, 0, 2.6, 0, roofMat);
    roof.rotation.x = 0.18;
    const ramp = addBox(0.65, 0.1, 1.5, 0, 0.45, 1.8, darkWoodMat);
    ramp.rotation.x = 0.45;
    // Fenced run posts
    for (const rx of [-1.6, 1.6]) {
      addBox(0.14, 1.0, 0.14, rx, 0.5, 3.2, whiteMat);
    }
    addBox(3.3, 0.1, 0.08, 0, 0.85, 3.2, whiteMat);

    scene.add(group);
    colliders.push({ id, minX: x - 1.9, maxX: x + 1.9, minZ: z - 2.1, maxZ: z + 3.4 });
    interactables.push({
      id,
      title: 'Deluxe Chicken Coop',
      subtitle: 'Poultry Habitat',
      description: 'Elevated nesting boxes keep hens & ducks laying eggs 50% faster!',
      soundType: 'chicken',
      position: new THREE.Vector3(x, y, z + 3.6),
      radius: 3.4,
      actionLabel: 'Inspect Coop',
    });
  } else if (id === 'storage_shed') {
    const x = -5.2;
    const z = -24.2;
    const y = groundHeightAt(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const addBox = buildHelper(group);

    addBox(6.8, 0.45, 5.4, 0, 0.22, 0, stoneMat);
    addBox(6.4, 3.1, 5.0, 0, 1.95, 0, creamMat);
    addBox(3.2, 2.4, 0.22, 0, 1.5, 2.52, barnMat);
    addBox(0.16, 2.4, 0.25, 0, 1.5, 2.54, whiteMat);
    // Loading dock + grain crates
    addBox(6.6, 0.26, 1.4, 0, 0.35, 3.2, darkWoodMat);
    addBox(0.9, 0.75, 0.9, -2.2, 0.85, 3.2, darkWoodMat);
    addBox(0.85, 0.7, 0.85, -1.2, 0.82, 3.25, hayMat);

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-3.6, 0);
    roofShape.lineTo(0, 1.75);
    roofShape.lineTo(3.6, 0);
    roofShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 5.6, bevelEnabled: false });
    rGeo.translate(0, 3.5, -2.8);
    const rMesh = new THREE.Mesh(rGeo, roofMat);
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    group.add(rMesh);
    disposables.push(rGeo);

    scene.add(group);
    colliders.push({ id, minX: x - 3.6, maxX: x + 3.6, minZ: z - 2.9, maxZ: z + 3.9 });
    interactables.push({
      id,
      title: 'Storage Granary',
      subtitle: '+20% Economy Value',
      description: 'Dry-cured timber granary preserving crops & boosting all market sell prices by +20%.',
      soundType: 'wood',
      position: new THREE.Vector3(x, y, z + 4.2),
      radius: 4.0,
      actionLabel: 'Inspect Granary',
    });
  } else if (id === 'water_tank') {
    const x = 8.2;
    const z = 18.5;
    const y = groundHeightAt(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const addBox = buildHelper(group);

    // 4-leg timber trestle tower
    for (const lx of [-1.25, 1.25]) {
      for (const lz of [-1.25, 1.25]) {
        addBox(0.24, 4.0, 0.24, lx, 2.0, lz, darkWoodMat);
      }
    }
    addBox(2.9, 0.24, 2.9, 0, 4.05, 0, darkWoodMat);
    // Cross-braces
    const brace1 = addBox(2.6, 0.14, 0.14, 0, 2.1, 1.25, darkWoodMat);
    brace1.rotation.z = 0.65;
    const brace2 = addBox(2.6, 0.14, 0.14, 0, 2.1, -1.25, darkWoodMat);
    brace2.rotation.z = -0.65;

    // Banded Water Tank Cylinder + Conical Roof
    const tankGeo = new THREE.CylinderGeometry(1.55, 1.55, 2.7, 16);
    const tank = new THREE.Mesh(tankGeo, barnMat);
    tank.position.set(0, 5.5, 0);
    tank.castShadow = true;
    const hoopGeo = new THREE.CylinderGeometry(1.6, 1.6, 0.14, 16);
    const hoop1 = new THREE.Mesh(hoopGeo, metalMat);
    hoop1.position.set(0, 4.7, 0);
    const hoop2 = new THREE.Mesh(hoopGeo, metalMat);
    hoop2.position.set(0, 6.2, 0);
    const capGeo = new THREE.ConeGeometry(1.75, 1.15, 16);
    const cap = new THREE.Mesh(capGeo, roofMat);
    cap.position.set(0, 7.42, 0);
    cap.castShadow = true;
    // Delivery pipe & stone trough at base
    const pipeGeo = new THREE.CylinderGeometry(0.1, 0.1, 3.6, 8);
    const pipe = new THREE.Mesh(pipeGeo, metalMat);
    pipe.position.set(-1.35, 2.4, 0);
    addBox(1.8, 0.55, 0.95, -1.35, 0.28, 0, stoneMat);
    addBox(1.55, 0.1, 0.72, -1.35, 0.52, 0, waterMat);

    group.add(tank, hoop1, hoop2, cap, pipe);
    disposables.push(tankGeo, hoopGeo, capGeo, pipeGeo);

    scene.add(group);
    colliders.push({ id, minX: x - 1.9, maxX: x + 1.7, minZ: z - 1.6, maxZ: z + 1.6 });
    interactables.push({
      id,
      title: 'Elevated Water Tank',
      subtitle: 'Auto-Irrigation Active',
      description: 'Gravity-fed irrigation keeps field soil moist automatically and provides fresh water for Chestnut.',
      soundType: 'wood',
      position: new THREE.Vector3(x - 2.4, y, z),
      radius: 3.6,
      actionLabel: 'Inspect Water Tank',
    });
  } else if (id === 'pasture_fence') {
    const x1 = 11;
    const x2 = 25;
    const z1 = 26;
    const z2 = 35;

    const postGeo = new THREE.BoxGeometry(0.2, 1.24, 0.2);
    const railGeo = new THREE.BoxGeometry(3.0, 0.13, 0.09);
    disposables.push(postGeo, railGeo);

    const addFenceRun = (ax: number, az: number, bx: number, bz: number) => {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const count = Math.max(1, Math.round(len / 3));
      const angle = Math.atan2(dx, dz);

      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const mx = ax + dx * t;
        const mz = az + dz * t;
        const seg = new THREE.Group();
        seg.position.set(mx, groundHeightAt(mx, mz), mz);
        seg.rotation.y = angle - Math.PI / 2;

        const post = new THREE.Mesh(postGeo, whiteMat);
        post.position.set(0, 0.62, 0);
        post.castShadow = true;
        seg.add(post);

        if (i < count) {
          const spanLen = len / count;
          const topR = new THREE.Mesh(railGeo, whiteMat);
          topR.scale.x = spanLen / 3.0;
          topR.position.set(spanLen * 0.5, 0.96, 0);
          topR.castShadow = true;
          const botR = new THREE.Mesh(railGeo, whiteMat);
          botR.scale.x = spanLen / 3.0;
          botR.position.set(spanLen * 0.5, 0.5, 0);
          botR.castShadow = true;
          seg.add(topR, botR);
        }
        scene.add(seg);
      }

      colliders.push({
        id: `pfence_${ax}_${az}`,
        minX: Math.min(ax, bx) - 0.25,
        maxX: Math.max(ax, bx) + 0.25,
        minZ: Math.min(az, bz) - 0.25,
        maxZ: Math.max(az, bz) + 0.25,
      });
    };

    addFenceRun(x1, z1, x2, z1);
    addFenceRun(x2, z1, x2, z2);
    addFenceRun(x1, z2, x2, z2);
    addFenceRun(x1, z1, x1, z1 + 2.8);
    addFenceRun(x1, z2 - 2.8, x1, z2);

    // Grazing trough inside enclosure
    const tx = 18;
    const tz = 30.5;
    const ty = groundHeightAt(tx, tz);
    const trough = new THREE.Group();
    trough.position.set(tx, ty, tz);
    const addTBox = buildHelper(trough);
    addTBox(2.4, 0.55, 0.9, 0, 0.28, 0, darkWoodMat);
    addTBox(2.1, 0.22, 0.7, 0, 0.58, 0, hayMat);
    scene.add(trough);
  }

  return {};
}
