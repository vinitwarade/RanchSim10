import * as THREE from 'three';
import { groundHeightAt } from './terrain';
import type { AnimalRecord, AnimalSpecies } from './types';

export interface AnimalCatalogEntry {
  species: AnimalSpecies;
  label: string;
  buyPrice: number;
  sellPrice: number;
  produceType: 'milk' | 'eggs' | 'wool' | null;
  produceLabel: string;
  soundType: 'cow' | 'chicken' | 'dog';
  penCenter: { x: number; z: number };
  penRadius: number;
}

export const ANIMAL_CATALOG: Record<AnimalSpecies, AnimalCatalogEntry> = {
  cow: {
    species: 'cow',
    label: 'Dairy Cow',
    buyPrice: 180,
    sellPrice: 130,
    produceType: 'milk',
    produceLabel: 'Milk',
    soundType: 'cow',
    penCenter: { x: 19, z: -2 },
    penRadius: 5.5,
  },
  buffalo: {
    species: 'buffalo',
    label: 'Water Buffalo',
    buyPrice: 220,
    sellPrice: 165,
    produceType: 'milk',
    produceLabel: 'Buffalo Milk',
    soundType: 'cow',
    penCenter: { x: 24, z: -3.5 },
    penRadius: 4.5,
  },
  goat: {
    species: 'goat',
    label: 'Alpine Goat',
    buyPrice: 110,
    sellPrice: 80,
    produceType: 'milk',
    produceLabel: 'Goat Milk',
    soundType: 'cow',
    penCenter: { x: 15, z: 0.5 },
    penRadius: 4.2,
  },
  sheep: {
    species: 'sheep',
    label: 'Wool Sheep',
    buyPrice: 130,
    sellPrice: 95,
    produceType: 'wool',
    produceLabel: 'Wool',
    soundType: 'cow',
    penCenter: { x: 21, z: 1.5 },
    penRadius: 4.5,
  },
  pig: {
    species: 'pig',
    label: 'Farm Pig',
    buyPrice: 140,
    sellPrice: 110,
    produceType: null,
    produceLabel: 'Livestock',
    soundType: 'cow',
    penCenter: { x: 12.5, z: -13.5 },
    penRadius: 2.8,
  },
  chicken: {
    species: 'chicken',
    label: 'Hen',
    buyPrice: 35,
    sellPrice: 24,
    produceType: 'eggs',
    produceLabel: 'Eggs',
    soundType: 'chicken',
    penCenter: { x: 10.5, z: -9.5 },
    penRadius: 3.2,
  },
  duck: {
    species: 'duck',
    label: 'Pond Duck',
    buyPrice: 45,
    sellPrice: 32,
    produceType: 'eggs',
    produceLabel: 'Duck Eggs',
    soundType: 'chicken',
    penCenter: { x: 19.5, z: 12.5 },
    penRadius: 3.4,
  },
  dog: {
    species: 'dog',
    label: 'Ranch Dog',
    buyPrice: 120,
    sellPrice: 90,
    produceType: null,
    produceLabel: 'Companion',
    soundType: 'dog',
    penCenter: { x: -11.2, z: -6.8 },
    penRadius: 2.2,
  },
};

export interface LiveAnimalInstance {
  record: AnimalRecord;
  group: THREE.Group;
  headPivot: THREE.Group;
  tailPivot?: THREE.Group;
  phase: number;
  wanderAngle: number;
  wanderTimer: number;
}

export function createAnimalMesh(
  species: AnimalSpecies,
  isBaby: boolean,
  disposables: Array<{ dispose: () => void }>
): { group: THREE.Group; headPivot: THREE.Group; tailPivot?: THREE.Group } {
  const res =
    species === 'cow'
      ? buildCowMesh(disposables)
      : species === 'buffalo'
      ? buildBuffaloMesh(disposables)
      : species === 'goat'
      ? buildGoatMesh(disposables)
      : species === 'sheep'
      ? buildSheepMesh(disposables)
      : species === 'pig'
      ? buildPigMesh(disposables)
      : species === 'chicken'
      ? buildChickenMesh(disposables)
      : species === 'duck'
      ? buildDuckMesh(disposables)
      : buildDogMesh(disposables);

  if (isBaby) {
    res.group.scale.setScalar(0.62);
  }
  return res;
}

export function spawnStarterAnimals(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>
): LiveAnimalInstance[] {
  const starters: Array<{
    id: string;
    name: string;
    species: AnimalSpecies;
    x: number;
    z: number;
    rot: number;
    produceReady?: boolean;
  }> = [
    { id: 'cow_1', name: 'Daisy', species: 'cow', x: 17.0, z: -2.0, rot: 0.5, produceReady: true },
    { id: 'cow_2', name: 'Clover', species: 'cow', x: 22.0, z: -4.2, rot: -1.1, produceReady: false },
    { id: 'buffalo_1', name: 'Bram', species: 'buffalo', x: 25.0, z: -1.5, rot: -2.2, produceReady: true },
    { id: 'goat_1', name: 'Pip', species: 'goat', x: 14.5, z: 1.0, rot: 1.1, produceReady: true },
    { id: 'sheep_1', name: 'Cotton', species: 'sheep', x: 20.5, z: 1.8, rot: -0.4, produceReady: true },
    { id: 'pig_1', name: 'Rosie', species: 'pig', x: 12.2, z: -13.0, rot: 0.8 },
    { id: 'chicken_1', name: 'Henrietta', species: 'chicken', x: 10.2, z: -10.2, rot: 0.4, produceReady: true },
    { id: 'chicken_2', name: 'Sunny', species: 'chicken', x: 11.4, z: -9.2, rot: 2.1, produceReady: true },
    { id: 'chicken_3', name: 'Ginger', species: 'chicken', x: 9.4, z: -8.9, rot: -0.9, produceReady: false },
    { id: 'duck_1', name: 'Puddles', species: 'duck', x: 18.8, z: 12.4, rot: 0.6, produceReady: true },
    { id: 'duck_2', name: 'Quackers', species: 'duck', x: 20.2, z: 11.4, rot: -1.4, produceReady: false },
    { id: 'dog_1', name: 'Barnaby', species: 'dog', x: -11.2, z: -6.8, rot: 0.4 },
  ];

  return starters.map((s, idx) => {
    const cat = ANIMAL_CATALOG[s.species];
    const mesh = createAnimalMesh(s.species, false, disposables);
    mesh.group.position.set(s.x, groundHeightAt(s.x, s.z), s.z);
    mesh.group.rotation.y = s.rot;
    scene.add(mesh.group);

    return {
      record: {
        id: s.id,
        name: s.name,
        species: s.species,
        isBaby: false,
        fed: true,
        produceType: cat.produceType,
        produceReady: Boolean(s.produceReady),
        produceProgress: s.produceReady ? 100 : 40,
        sellPrice: cat.sellPrice,
      },
      group: mesh.group,
      headPivot: mesh.headPivot,
      tailPivot: mesh.tailPivot,
      phase: idx * 1.37,
      wanderAngle: s.rot,
      wanderTimer: 2 + (idx % 4),
    };
  });
}

export function spawnBoughtOrBredAnimal(
  scene: THREE.Scene,
  species: AnimalSpecies,
  name: string,
  isBaby: boolean,
  disposables: Array<{ dispose: () => void }>
): LiveAnimalInstance {
  const cat = ANIMAL_CATALOG[species];
  const angle = Math.random() * Math.PI * 2;
  const dist = Math.random() * (cat.penRadius * 0.65);
  const x = cat.penCenter.x + Math.cos(angle) * dist;
  const z = cat.penCenter.z + Math.sin(angle) * dist;
  const mesh = createAnimalMesh(species, isBaby, disposables);
  mesh.group.position.set(x, groundHeightAt(x, z), z);
  mesh.group.rotation.y = Math.random() * Math.PI * 2;
  scene.add(mesh.group);

  return {
    record: {
      id: `${species}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      name,
      species,
      isBaby,
      fed: true,
      produceType: isBaby ? null : cat.produceType,
      produceReady: false,
      produceProgress: 0,
      sellPrice: isBaby ? Math.round(cat.sellPrice * 0.5) : cat.sellPrice,
    },
    group: mesh.group,
    headPivot: mesh.headPivot,
    tailPivot: mesh.tailPivot,
    phase: Math.random() * 6,
    wanderAngle: mesh.group.rotation.y,
    wanderTimer: 2 + Math.random() * 3,
  };
}

function buildCowMesh(disposables: Array<{ dispose: () => void }>) {
  const group = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#faf6ed', roughness: 0.82 });
  const spotMat = new THREE.MeshStandardMaterial({ color: '#2b2826', roughness: 0.88 });
  const hornMat = new THREE.MeshStandardMaterial({ color: '#e5dac3', roughness: 0.48 });
  const noseMat = new THREE.MeshStandardMaterial({ color: '#f2a2a7', roughness: 0.7 });
  disposables.push(whiteMat, spotMat, hornMat, noseMat);

  const bodyGeo = new THREE.BoxGeometry(0.84, 0.78, 1.48);
  const body = new THREE.Mesh(bodyGeo, whiteMat);
  body.position.set(0, 0.96, 0);
  body.castShadow = true;

  const spotGeo = new THREE.BoxGeometry(0.86, 0.44, 0.56);
  const spot = new THREE.Mesh(spotGeo, spotMat);
  spot.position.set(0, 1.02, -0.15);

  const legGeo = new THREE.BoxGeometry(0.18, 0.62, 0.18);
  for (const lx of [-0.26, 0.26]) {
    for (const lz of [-0.52, 0.52]) {
      const leg = new THREE.Mesh(legGeo, whiteMat);
      leg.position.set(lx, 0.31, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.08, 0.75);
  const headGeo = new THREE.BoxGeometry(0.46, 0.44, 0.52);
  const head = new THREE.Mesh(headGeo, whiteMat);
  head.position.set(0, 0.04, 0.22);
  head.castShadow = true;

  const muzzleGeo = new THREE.BoxGeometry(0.38, 0.22, 0.16);
  const muzzle = new THREE.Mesh(muzzleGeo, noseMat);
  muzzle.position.set(0, -0.06, 0.49);

  const hornGeo = new THREE.ConeGeometry(0.05, 0.18, 6);
  const hL = new THREE.Mesh(hornGeo, hornMat);
  hL.position.set(-0.22, 0.3, 0.12);
  hL.rotation.z = 0.4;
  const hR = new THREE.Mesh(hornGeo, hornMat);
  hR.position.set(0.22, 0.3, 0.12);
  hR.rotation.z = -0.4;

  headPivot.add(head, muzzle, hL, hR);
  group.add(body, spot, headPivot);
  disposables.push(bodyGeo, spotGeo, legGeo, headGeo, muzzleGeo, hornGeo);
  return { group, headPivot };
}

function buildBuffaloMesh(disposables: Array<{ dispose: () => void }>) {
  const group = new THREE.Group();
  const hideMat = new THREE.MeshStandardMaterial({ color: '#3b3c42', roughness: 0.86 });
  const hornMat = new THREE.MeshStandardMaterial({ color: '#d2cab8', roughness: 0.45 });
  disposables.push(hideMat, hornMat);

  const bodyGeo = new THREE.BoxGeometry(0.96, 0.86, 1.62);
  const body = new THREE.Mesh(bodyGeo, hideMat);
  body.position.set(0, 1.02, 0);
  body.castShadow = true;

  const humpGeo = new THREE.BoxGeometry(0.76, 0.32, 0.62);
  const hump = new THREE.Mesh(humpGeo, hideMat);
  hump.position.set(0, 1.48, 0.38);
  hump.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.22, 0.64, 0.22);
  for (const lx of [-0.3, 0.3]) {
    for (const lz of [-0.56, 0.56]) {
      const leg = new THREE.Mesh(legGeo, hideMat);
      leg.position.set(lx, 0.32, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.12, 0.82);
  const headGeo = new THREE.BoxGeometry(0.5, 0.46, 0.56);
  const head = new THREE.Mesh(headGeo, hideMat);
  head.position.set(0, 0.02, 0.24);
  head.castShadow = true;

  const hornGeo = new THREE.BoxGeometry(0.42, 0.1, 0.12);
  const hL = new THREE.Mesh(hornGeo, hornMat);
  hL.position.set(-0.34, 0.24, 0.12);
  hL.rotation.z = -0.35;
  const hR = new THREE.Mesh(hornGeo, hornMat);
  hR.position.set(0.34, 0.24, 0.12);
  hR.rotation.z = 0.35;

  headPivot.add(head, hL, hR);
  group.add(body, hump, headPivot);
  disposables.push(bodyGeo, humpGeo, legGeo, headGeo, hornGeo);
  return { group, headPivot };
}

function buildGoatMesh(disposables: Array<{ dispose: () => void }>) {
  const group = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: '#d8c3a5', roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#4d3b2f', roughness: 0.85 });
  const hornMat = new THREE.MeshStandardMaterial({ color: '#e5dcc5', roughness: 0.5 });
  disposables.push(coatMat, darkMat, hornMat);

  const bodyGeo = new THREE.BoxGeometry(0.46, 0.48, 0.92);
  const body = new THREE.Mesh(bodyGeo, coatMat);
  body.position.set(0, 0.68, 0);
  body.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.11, 0.44, 0.11);
  for (const lx of [-0.15, 0.15]) {
    for (const lz of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(legGeo, darkMat);
      leg.position.set(lx, 0.22, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.86, 0.46);
  const headGeo = new THREE.BoxGeometry(0.26, 0.28, 0.36);
  const head = new THREE.Mesh(headGeo, coatMat);
  head.position.set(0, 0.08, 0.14);
  head.castShadow = true;

  const beardGeo = new THREE.BoxGeometry(0.08, 0.14, 0.08);
  const beard = new THREE.Mesh(beardGeo, darkMat);
  beard.position.set(0, -0.08, 0.26);

  const hornGeo = new THREE.ConeGeometry(0.04, 0.22, 5);
  const hL = new THREE.Mesh(hornGeo, hornMat);
  hL.position.set(-0.08, 0.28, 0.08);
  hL.rotation.x = -0.35;
  const hR = new THREE.Mesh(hornGeo, hornMat);
  hR.position.set(0.08, 0.28, 0.08);
  hR.rotation.x = -0.35;

  headPivot.add(head, beard, hL, hR);
  group.add(body, headPivot);
  disposables.push(bodyGeo, legGeo, headGeo, beardGeo, hornGeo);
  return { group, headPivot };
}

function buildSheepMesh(disposables: Array<{ dispose: () => void }>) {
  const group = new THREE.Group();
  const woolMat = new THREE.MeshStandardMaterial({ color: '#fbf8f1', roughness: 0.94, flatShading: true });
  const faceMat = new THREE.MeshStandardMaterial({ color: '#3b3735', roughness: 0.82 });
  disposables.push(woolMat, faceMat);

  const woolGeo = new THREE.DodecahedronGeometry(0.56, 0);
  const wool = new THREE.Mesh(woolGeo, woolMat);
  wool.scale.set(0.95, 0.85, 1.3);
  wool.position.set(0, 0.68, 0);
  wool.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.12, 0.42, 0.12);
  for (const lx of [-0.2, 0.2]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(legGeo, faceMat);
      leg.position.set(lx, 0.21, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, 0.56);
  const headGeo = new THREE.BoxGeometry(0.3, 0.28, 0.34);
  const head = new THREE.Mesh(headGeo, faceMat);
  head.position.set(0, 0.02, 0.14);
  head.castShadow = true;
  headPivot.add(head);

  group.add(wool, headPivot);
  disposables.push(woolGeo, legGeo, headGeo);
  return { group, headPivot };
}

function buildPigMesh(disposables: Array<{ dispose: () => void }>) {
  const group = new THREE.Group();
  const pinkMat = new THREE.MeshStandardMaterial({ color: '#f5a3a9', roughness: 0.74 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: '#e37b84', roughness: 0.68 });
  disposables.push(pinkMat, snoutMat);

  const bodyGeo = new THREE.BoxGeometry(0.62, 0.52, 1.05);
  const body = new THREE.Mesh(bodyGeo, pinkMat);
  body.position.set(0, 0.52, 0);
  body.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.14, 0.32, 0.14);
  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(legGeo, pinkMat);
      leg.position.set(lx, 0.16, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.58, 0.52);
  const headGeo = new THREE.BoxGeometry(0.42, 0.38, 0.36);
  const head = new THREE.Mesh(headGeo, pinkMat);
  head.position.set(0, 0, 0.16);
  head.castShadow = true;

  const snoutGeo = new THREE.BoxGeometry(0.22, 0.16, 0.12);
  const snout = new THREE.Mesh(snoutGeo, snoutMat);
  snout.position.set(0, -0.04, 0.36);

  headPivot.add(head, snout);
  group.add(body, headPivot);
  disposables.push(bodyGeo, legGeo, headGeo, snoutGeo);
  return { group, headPivot };
}

function buildChickenMesh(disposables: Array<{ dispose: () => void }>) {
  const group = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({ color: '#fff9ed', roughness: 0.84 });
  const combMat = new THREE.MeshStandardMaterial({ color: '#e03e2d', roughness: 0.58 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#f0a629', roughness: 0.52 });
  disposables.push(featherMat, combMat, beakMat);

  const bodyGeo = new THREE.BoxGeometry(0.28, 0.26, 0.36);
  const body = new THREE.Mesh(bodyGeo, featherMat);
  body.position.set(0, 0.24, 0);
  body.castShadow = true;

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.36, 0.15);
  const headGeo = new THREE.BoxGeometry(0.16, 0.18, 0.16);
  const head = new THREE.Mesh(headGeo, featherMat);
  head.position.set(0, 0.08, 0.04);

  const combGeo = new THREE.BoxGeometry(0.05, 0.08, 0.1);
  const comb = new THREE.Mesh(combGeo, combMat);
  comb.position.set(0, 0.19, 0.04);

  const beakGeo = new THREE.ConeGeometry(0.04, 0.1, 4);
  beakGeo.rotateX(Math.PI / 2);
  const beak = new THREE.Mesh(beakGeo, beakMat);
  beak.position.set(0, 0.07, 0.16);

  headPivot.add(head, comb, beak);

  const legGeo = new THREE.BoxGeometry(0.04, 0.14, 0.04);
  const legL = new THREE.Mesh(legGeo, beakMat);
  legL.position.set(-0.07, 0.07, 0);
  const legR = new THREE.Mesh(legGeo, beakMat);
  legR.position.set(0.07, 0.07, 0);

  group.add(body, headPivot, legL, legR);
  disposables.push(bodyGeo, headGeo, combGeo, beakGeo, legGeo);
  return { group, headPivot };
}

function buildDuckMesh(disposables: Array<{ dispose: () => void }>) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f4efe2', roughness: 0.8 });
  const headGreenMat = new THREE.MeshStandardMaterial({ color: '#2b7a4b', roughness: 0.65 });
  const billMat = new THREE.MeshStandardMaterial({ color: '#f2a429', roughness: 0.55 });
  disposables.push(bodyMat, headGreenMat, billMat);

  const bodyGeo = new THREE.BoxGeometry(0.28, 0.22, 0.42);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.set(0, 0.2, 0);
  body.castShadow = true;

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.32, 0.18);
  const neckGeo = new THREE.BoxGeometry(0.13, 0.18, 0.13);
  const neck = new THREE.Mesh(neckGeo, headGreenMat);
  neck.position.set(0, 0.08, 0.02);

  const billGeo = new THREE.BoxGeometry(0.11, 0.05, 0.16);
  const bill = new THREE.Mesh(billGeo, billMat);
  bill.position.set(0, 0.11, 0.14);

  headPivot.add(neck, bill);
  group.add(body, headPivot);
  disposables.push(bodyGeo, neckGeo, billGeo);
  return { group, headPivot };
}

function buildDogMesh(disposables: Array<{ dispose: () => void }>) {
  const group = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: '#d48d42', roughness: 0.82 });
  const collarMat = new THREE.MeshStandardMaterial({ color: '#cc3a2b', roughness: 0.52 });
  disposables.push(furMat, collarMat);

  const bodyGeo = new THREE.BoxGeometry(0.38, 0.36, 0.72);
  const body = new THREE.Mesh(bodyGeo, furMat);
  body.position.set(0, 0.46, 0);
  body.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.1, 0.3, 0.1);
  for (const lx of [-0.12, 0.12]) {
    for (const lz of [-0.24, 0.24]) {
      const l = new THREE.Mesh(legGeo, furMat);
      l.position.set(lx, 0.15, lz);
      l.castShadow = true;
      group.add(l);
    }
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.58, 0.34);
  const collarGeo = new THREE.BoxGeometry(0.28, 0.1, 0.12);
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.set(0, -0.02, 0.02);

  const headGeo = new THREE.BoxGeometry(0.28, 0.26, 0.3);
  const head = new THREE.Mesh(headGeo, furMat);
  head.position.set(0, 0.1, 0.14);
  head.castShadow = true;

  const snoutGeo = new THREE.BoxGeometry(0.16, 0.12, 0.16);
  const snout = new THREE.Mesh(snoutGeo, furMat);
  snout.position.set(0, 0.05, 0.32);

  headPivot.add(collar, head, snout);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.56, -0.36);
  const tailGeo = new THREE.BoxGeometry(0.08, 0.26, 0.08);
  const tail = new THREE.Mesh(tailGeo, furMat);
  tail.position.set(0, 0.1, -0.06);
  tail.rotation.x = -0.5;
  tailPivot.add(tail);

  group.add(body, headPivot, tailPivot);
  disposables.push(bodyGeo, legGeo, collarGeo, headGeo, snoutGeo, tailGeo);
  return { group, headPivot, tailPivot };
}
