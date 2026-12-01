import * as THREE from 'three';
import { groundHeightAt } from './terrain';
import { createContactShadowTexture } from './textures';
import type { VehicleKind, VehicleRecord } from './types';

export interface VehicleCatalogEntry {
  kind: VehicleKind;
  label: string;
  description: string;
  buyPrice: number;
  maxSpeedKmh: number;
  maxSpeedMs: number;
  accel: number;
  turnRate: number;
  radius: number;
  canDrive: boolean;
  canTow: boolean;
  canHarvest: boolean;
  defaultSpawn: { x: number; z: number; yaw: number };
}

export const VEHICLE_CATALOG: Record<VehicleKind, VehicleCatalogEntry> = {
  pickup: {
    kind: 'pickup',
    label: "Grandpa's Pickup",
    description: 'Fast two-tone farm pickup truck with flatbed and trailer hitch.',
    buyPrice: 480,
    maxSpeedKmh: 58,
    maxSpeedMs: 16.5,
    accel: 18,
    turnRate: 2.3,
    radius: 1.9,
    canDrive: true,
    canTow: true,
    canHarvest: false,
    defaultSpawn: { x: 4.5, z: -4.5, yaw: -0.35 },
  },
  tractor: {
    kind: 'tractor',
    label: 'Farm Tractor',
    description: 'High-torque green utility tractor built for towing ranch trailers.',
    buyPrice: 340,
    maxSpeedKmh: 36,
    maxSpeedMs: 10.8,
    accel: 15,
    turnRate: 2.6,
    radius: 1.75,
    canDrive: true,
    canTow: true,
    canHarvest: false,
    defaultSpawn: { x: -3.8, z: -15.5, yaw: 0.4 },
  },
  harvester: {
    kind: 'harvester',
    label: 'Combine Harvester',
    description: 'Automated harvesting header cuts & collects ready crops as you drive!',
    buyPrice: 520,
    maxSpeedKmh: 30,
    maxSpeedMs: 9.0,
    accel: 12,
    turnRate: 1.85,
    radius: 2.35,
    canDrive: true,
    canTow: false,
    canHarvest: true,
    defaultSpawn: { x: -2.0, z: 21.0, yaw: Math.PI },
  },
  trailer: {
    kind: 'trailer',
    label: 'Utility Trailer',
    description: 'Hitch behind Pickup or Tractor (press T) for hay and crop hauling.',
    buyPrice: 140,
    maxSpeedKmh: 0,
    maxSpeedMs: 0,
    accel: 0,
    turnRate: 0,
    radius: 1.65,
    canDrive: false,
    canTow: false,
    canHarvest: false,
    defaultSpawn: { x: -8.5, z: -16.5, yaw: 0.4 },
  },
};

export interface LiveVehicleInstance {
  record: VehicleRecord;
  root: THREE.Group;
  visual: THREE.Group;
  wheels: THREE.Object3D[];
  reel?: THREE.Object3D;
  shadowPlane: THREE.Mesh;
  speedMs: number;
  steerAngle: number;
  hitchBackOffset: number;
  hitchFrontOffset: number;
}

export function spawnStarterVehicles(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>
): LiveVehicleInstance[] {
  // Grandpa's Pickup starts ready to drive in the yard
  return [spawnVehicle(scene, 'pickup', "Grandpa's Pickup", disposables, true)];
}

interface BuiltVehicleMesh {
  root: THREE.Group;
  visual: THREE.Group;
  wheels: THREE.Object3D[];
  reel?: THREE.Object3D;
  shadowPlane: THREE.Mesh;
  hitchBackOffset: number;
  hitchFrontOffset: number;
}

export function spawnVehicle(
  scene: THREE.Scene,
  kind: VehicleKind,
  name: string,
  disposables: Array<{ dispose: () => void }>,
  isStarter = false,
  existingCount = 0
): LiveVehicleInstance {
  const cat = VEHICLE_CATALOG[kind];
  const offsetIndex = isStarter ? 0 : existingCount;
  const x = cat.defaultSpawn.x + offsetIndex * 3.4;
  const z = cat.defaultSpawn.z + (offsetIndex % 2) * 2.2;
  const y = groundHeightAt(x, z);

  const built: BuiltVehicleMesh =
    kind === 'pickup'
      ? buildPickupMesh(disposables)
      : kind === 'tractor'
      ? buildTractorMesh(disposables)
      : kind === 'harvester'
      ? buildHarvesterMesh(disposables)
      : buildTrailerMesh(disposables);

  built.root.position.set(x, y, z);
  built.root.rotation.y = cat.defaultSpawn.yaw;
  scene.add(built.root);

  return {
    record: {
      id: isStarter ? 'pickup_starter' : `${kind}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      kind,
      name,
      buyPrice: cat.buyPrice,
      maxSpeedKmh: cat.maxSpeedKmh,
      fuel: 100,
      attachedTrailerId: null,
      attachedToId: null,
    },
    root: built.root,
    visual: built.visual,
    wheels: built.wheels,
    reel: built.reel,
    shadowPlane: built.shadowPlane,
    speedMs: 0,
    steerAngle: 0,
    hitchBackOffset: built.hitchBackOffset,
    hitchFrontOffset: built.hitchFrontOffset,
  };
}

function makeVehicleShadow(
  w: number,
  d: number,
  disposables: Array<{ dispose: () => void }>
): THREE.Mesh {
  const tex = createContactShadowTexture();
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.44,
  });
  disposables.push(tex, geo, mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.04;
  return mesh;
}

function buildPickupMesh(disposables: Array<{ dispose: () => void }>) {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);
  const shadowPlane = makeVehicleShadow(3.1, 5.4, disposables);
  root.add(shadowPlane);

  const paintMat = new THREE.MeshStandardMaterial({ color: '#2b958f', roughness: 0.36, metalness: 0.25 });
  const cabTopMat = new THREE.MeshStandardMaterial({ color: '#fbf5e8', roughness: 0.35, metalness: 0.12 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#9be0f7', roughness: 0.08, metalness: 0.2 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#9aa4ad', roughness: 0.32, metalness: 0.72 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.9 });
  const hayMat = new THREE.MeshStandardMaterial({ color: '#e6b843', roughness: 0.9 });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: '#fff8cf',
    emissive: '#ffe38a',
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  disposables.push(paintMat, cabTopMat, glassMat, metalMat, tireMat, hayMat, headLightMat);

  const addPart = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    visual.add(m);
    disposables.push(g);
  };

  addPart(2.05, 0.72, 4.6, 0, 0.78, 0, paintMat);
  addPart(1.85, 0.45, 1.9, 0, 1.18, -1.25, hayMat);
  addPart(1.94, 0.88, 1.75, 0, 1.56, 0.55, cabTopMat);
  addPart(1.78, 0.62, 0.08, 0, 1.58, 1.44, glassMat);
  addPart(1.78, 0.54, 0.08, 0, 1.58, -0.32, glassMat);
  addPart(2.14, 0.22, 0.22, 0, 0.52, 2.34, metalMat);
  addPart(2.14, 0.22, 0.22, 0, 0.52, -2.34, metalMat);
  addPart(0.28, 0.22, 0.08, -0.72, 0.88, 2.31, headLightMat);
  addPart(0.28, 0.22, 0.08, 0.72, 0.88, 2.31, headLightMat);

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 10);
  rimGeo.rotateZ(Math.PI / 2);
  disposables.push(wheelGeo, rimGeo);

  const wheels: THREE.Object3D[] = [];
  for (const wx of [-0.98, 0.98]) {
    for (const wz of [-1.42, 1.42]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.42, wz);
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.castShadow = true;
      const r = new THREE.Mesh(rimGeo, metalMat);
      wg.add(w, r);
      visual.add(wg);
      wheels.push(wg);
    }
  }

  return { root, visual, wheels, shadowPlane, hitchBackOffset: 2.5, hitchFrontOffset: 0 };
}

function buildTractorMesh(disposables: Array<{ dispose: () => void }>) {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);
  const shadowPlane = makeVehicleShadow(2.8, 4.2, disposables);
  root.add(shadowPlane);

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#3b9b34', roughness: 0.42, metalness: 0.18 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#f2c438', roughness: 0.38, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#272a2f', roughness: 0.85 });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#382a20', roughness: 0.8 });
  disposables.push(bodyMat, rimMat, darkMat, seatMat);

  const addPart = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    visual.add(m);
    disposables.push(g);
  };

  // Hood, chassis, grille, seat, rollbar & exhaust
  addPart(1.15, 0.85, 1.9, 0, 1.05, 0.65, bodyMat);
  addPart(1.35, 0.55, 2.9, 0, 0.72, -0.1, darkMat);
  addPart(1.18, 0.75, 0.1, 0, 1.06, 1.62, rimMat);
  addPart(0.68, 0.28, 0.65, 0, 1.38, -0.75, seatMat);
  addPart(0.1, 1.25, 0.1, -0.68, 1.85, -1.05, darkMat);
  addPart(0.1, 1.25, 0.1, 0.68, 1.85, -1.05, darkMat);
  addPart(1.46, 0.12, 0.12, 0, 2.48, -1.05, darkMat);
  // Exhaust pipe
  const exGeo = new THREE.CylinderGeometry(0.07, 0.08, 0.9, 8);
  const ex = new THREE.Mesh(exGeo, darkMat);
  ex.position.set(0.38, 1.85, 0.95);
  ex.castShadow = true;
  visual.add(ex);
  disposables.push(exGeo);

  const wheels: THREE.Object3D[] = [];
  // Big rear wheels
  const bigGeo = new THREE.CylinderGeometry(0.74, 0.74, 0.44, 16);
  bigGeo.rotateZ(Math.PI / 2);
  const bigRimGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.46, 12);
  bigRimGeo.rotateZ(Math.PI / 2);
  // Smaller front wheels
  const smGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14);
  smGeo.rotateZ(Math.PI / 2);
  const smRimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10);
  smRimGeo.rotateZ(Math.PI / 2);
  disposables.push(bigGeo, bigRimGeo, smGeo, smRimGeo);

  for (const wx of [-0.95, 0.95]) {
    const rw = new THREE.Group();
    rw.position.set(wx, 0.74, -0.88);
    const t = new THREE.Mesh(bigGeo, darkMat);
    t.castShadow = true;
    const r = new THREE.Mesh(bigRimGeo, rimMat);
    rw.add(t, r);
    visual.add(rw);
    wheels.push(rw);
  }
  for (const wx of [-0.82, 0.82]) {
    const fw = new THREE.Group();
    fw.position.set(wx, 0.42, 1.28);
    const t = new THREE.Mesh(smGeo, darkMat);
    t.castShadow = true;
    const r = new THREE.Mesh(smRimGeo, rimMat);
    fw.add(t, r);
    visual.add(fw);
    wheels.push(fw);
  }

  return { root, visual, wheels, shadowPlane, hitchBackOffset: 1.85, hitchFrontOffset: 0 };
}

function buildHarvesterMesh(disposables: Array<{ dispose: () => void }>) {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);
  const shadowPlane = makeVehicleShadow(4.5, 6.2, disposables);
  root.add(shadowPlane);

  const redMat = new THREE.MeshStandardMaterial({ color: '#d43d2c', roughness: 0.4, metalness: 0.2 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#f2c438', roughness: 0.42, metalness: 0.2 });
  const cabMat = new THREE.MeshStandardMaterial({ color: '#8ad8f5', roughness: 0.1, metalness: 0.2 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#f5efe0', roughness: 0.55 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#22252a', roughness: 0.9 });
  disposables.push(redMat, yellowMat, cabMat, creamMat, tireMat);

  const addPart = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    visual.add(m);
    disposables.push(g);
  };

  // Main body + grain tank + cab
  addPart(2.4, 1.6, 3.8, 0, 1.35, -0.35, redMat);
  addPart(2.2, 0.65, 2.2, 0, 2.45, -0.95, creamMat);
  addPart(1.65, 1.15, 1.45, 0, 2.48, 0.95, cabMat);
  addPart(1.75, 0.16, 1.55, 0, 3.12, 0.95, creamMat);

  // Header deck + rotating golden threshing reel
  addPart(4.2, 0.52, 1.15, 0, 0.65, 2.15, redMat);
  const reel = new THREE.Group();
  reel.position.set(0, 0.95, 2.45);
  const reelCoreGeo = new THREE.CylinderGeometry(0.14, 0.14, 4.0, 10);
  reelCoreGeo.rotateZ(Math.PI / 2);
  const reelCore = new THREE.Mesh(reelCoreGeo, yellowMat);
  const barGeo = new THREE.BoxGeometry(3.9, 0.08, 0.08);
  disposables.push(reelCoreGeo, barGeo);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const bar = new THREE.Mesh(barGeo, yellowMat);
    bar.position.set(0, Math.sin(a) * 0.34, Math.cos(a) * 0.34);
    reel.add(bar);
  }
  reel.add(reelCore);
  visual.add(reel);

  const wGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.44, 14);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.46, 10);
  rGeo.rotateZ(Math.PI / 2);
  disposables.push(wGeo, rGeo);

  const wheels: THREE.Object3D[] = [];
  for (const wx of [-1.25, 1.25]) {
    for (const wz of [-1.6, 0.85]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.68, wz);
      const t = new THREE.Mesh(wGeo, tireMat);
      t.castShadow = true;
      const r = new THREE.Mesh(rGeo, yellowMat);
      wg.add(t, r);
      visual.add(wg);
      wheels.push(wg);
    }
  }

  return { root, visual, wheels, reel, shadowPlane, hitchBackOffset: 2.3, hitchFrontOffset: 0 };
}

function buildTrailerMesh(disposables: Array<{ dispose: () => void }>) {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);
  const shadowPlane = makeVehicleShadow(2.7, 4.2, disposables);
  root.add(shadowPlane);

  const woodMat = new THREE.MeshStandardMaterial({ color: '#9c6738', roughness: 0.86 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#3b4147', roughness: 0.45, metalness: 0.6 });
  const hayMat = new THREE.MeshStandardMaterial({ color: '#e6b843', roughness: 0.9 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#22252a', roughness: 0.9 });
  disposables.push(woodMat, steelMat, hayMat, tireMat);

  const addPart = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    visual.add(m);
    disposables.push(g);
  };

  // Flatbed + wooden side rails + hay bales + front drawbar tongue
  addPart(2.1, 0.18, 3.3, 0, 0.58, -0.1, steelMat);
  addPart(2.05, 0.5, 0.12, 0, 0.9, -1.7, woodMat);
  addPart(0.12, 0.5, 3.25, -1.0, 0.9, -0.1, woodMat);
  addPart(0.12, 0.5, 3.25, 1.0, 0.9, -0.1, woodMat);
  addPart(1.5, 0.55, 2.2, 0, 0.95, -0.15, hayMat);
  addPart(0.16, 0.14, 1.25, 0, 0.56, 2.1, steelMat);

  const wGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 14);
  wGeo.rotateZ(Math.PI / 2);
  disposables.push(wGeo);

  const wheels: THREE.Object3D[] = [];
  for (const wx of [-1.08, 1.08]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.38, -0.2);
    const t = new THREE.Mesh(wGeo, tireMat);
    t.castShadow = true;
    wg.add(t);
    visual.add(wg);
    wheels.push(wg);
  }

  return { root, visual, wheels, shadowPlane, hitchBackOffset: 1.7, hitchFrontOffset: 2.6 };
}
