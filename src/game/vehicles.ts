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
  const shadowPlane = makeVehicleShadow(3.2, 5.6, disposables);
  root.add(shadowPlane);

  // Realistic PBR materials for vintage blue pickup
  const vintageBlueMat = new THREE.MeshStandardMaterial({ color: '#2286c3', roughness: 0.28, metalness: 0.32 });
  const creamRoofMat = new THREE.MeshStandardMaterial({ color: '#fcf8ec', roughness: 0.35, metalness: 0.1 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.15, metalness: 0.88 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#2d3748', roughness: 0.5, metalness: 0.65 });
  const cargoBedMat = new THREE.MeshStandardMaterial({ color: '#4a5568', roughness: 0.65, metalness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#86d8f5',
    roughness: 0.05,
    metalness: 0.3,
    transparent: true,
    opacity: 0.72,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1a1d21', roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.8 });
  const hayMat = new THREE.MeshStandardMaterial({ color: '#e6b843', roughness: 0.9 });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: '#fffdf0',
    emissive: '#fffae0',
    emissiveIntensity: 0.8,
    roughness: 0.1,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#e53e3e',
    emissive: '#c53030',
    emissiveIntensity: 0.5,
    roughness: 0.2,
  });

  disposables.push(
    vintageBlueMat,
    creamRoofMat,
    chromeMat,
    darkMetalMat,
    cargoBedMat,
    glassMat,
    tireMat,
    rimMat,
    hayMat,
    headLightMat,
    taillightMat
  );

  const addPart = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    visual.add(m);
    disposables.push(g);
  };

  // 1. Lower chassis & running boards
  addPart(2.1, 0.45, 4.8, 0, 0.58, 0, vintageBlueMat);
  addPart(2.32, 0.12, 3.2, 0, 0.42, 0.1, darkMetalMat); // Running boards

  // 2. Rounded classic bonnet / hood & front fenders
  addPart(1.98, 0.65, 1.7, 0, 0.92, 1.35, vintageBlueMat);
  addPart(2.18, 0.45, 1.5, 0, 0.78, 1.45, vintageBlueMat); // Front fenders

  // 3. Cab & cream roof
  addPart(1.92, 0.92, 1.75, 0, 1.38, -0.25, vintageBlueMat);
  addPart(1.88, 0.22, 1.68, 0, 1.95, -0.25, creamRoofMat);

  // 4. Glass windows (Windshield & Rear window & side glass)
  addPart(1.78, 0.68, 0.08, 0, 1.48, 0.64, glassMat); // Front windshield
  addPart(1.78, 0.58, 0.08, 0, 1.48, -1.14, glassMat); // Rear window
  addPart(0.08, 0.58, 0.75, -0.98, 1.48, -0.25, glassMat); // Left side window
  addPart(0.08, 0.58, 0.75, 0.98, 1.48, -0.25, glassMat); // Right side window

  // 5. Cargo bed (Grey metallic with inner floor and side walls)
  addPart(2.05, 0.64, 2.3, 0, 0.96, -1.45, cargoBedMat);
  addPart(1.95, 0.48, 2.15, 0, 1.12, -1.45, hayMat); // Cargo hay bales inside bed

  // 6. Chrome Grille & Bumpers & Headlights
  addPart(1.4, 0.55, 0.12, 0, 0.88, 2.22, chromeMat); // Front grille
  addPart(2.2, 0.18, 0.22, 0, 0.52, 2.38, chromeMat); // Front bumper
  addPart(2.2, 0.18, 0.22, 0, 0.52, -2.42, chromeMat); // Rear bumper

  // Dual circular headlights
  const headlightGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16);
  headlightGeo.rotateX(Math.PI / 2);
  disposables.push(headlightGeo);

  const leftLight = new THREE.Mesh(headlightGeo, headLightMat);
  leftLight.position.set(-0.76, 0.92, 2.26);
  const rightLight = new THREE.Mesh(headlightGeo, headLightMat);
  rightLight.position.set(0.76, 0.92, 2.26);
  visual.add(leftLight, rightLight);

  // Taillights
  const tailGeo = new THREE.BoxGeometry(0.24, 0.16, 0.08);
  disposables.push(tailGeo);
  const leftTail = new THREE.Mesh(tailGeo, taillightMat);
  leftTail.position.set(-0.92, 0.98, -2.62);
  const rightTail = new THREE.Mesh(tailGeo, taillightMat);
  rightTail.position.set(0.92, 0.98, -2.62);
  visual.add(leftTail, rightTail);

  // Side mirrors & door handles
  addPart(0.22, 0.1, 0.08, -1.05, 1.42, 0.35, chromeMat);
  addPart(0.22, 0.1, 0.08, 1.05, 1.42, 0.35, chromeMat);
  addPart(0.08, 0.14, 0.04, -0.98, 1.25, 0.05, chromeMat);
  addPart(0.08, 0.14, 0.04, 0.98, 1.25, 0.05, chromeMat);

  // 7. Wheels with realistic tyres, rims & lug nuts
  const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.32, 20);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 16);
  rimGeo.rotateZ(Math.PI / 2);
  disposables.push(wheelGeo, rimGeo);

  const wheels: THREE.Object3D[] = [];
  // Positions: front left, front right, rear left, rear right
  const wheelPositions = [
    { x: -1.02, z: 1.45 },
    { x: 1.02, z: 1.45 },
    { x: -1.02, z: -1.55 },
    { x: 1.02, z: -1.55 },
  ];

  for (const pos of wheelPositions) {
    const wg = new THREE.Group();
    wg.position.set(pos.x, 0.44, pos.z);
    const tireMesh = new THREE.Mesh(wheelGeo, tireMat);
    tireMesh.castShadow = true;
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    wg.add(tireMesh, rimMesh);
    visual.add(wg);
    wheels.push(wg);
  }

  return { root, visual, wheels, shadowPlane, hitchBackOffset: 2.65, hitchFrontOffset: 0 };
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
