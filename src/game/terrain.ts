import * as THREE from 'three';
import { createGrassDetailTexture } from './textures';

export const WORLD_SIZE = 380;
export const PLAYABLE_RADIUS = 148;
export const POND_CENTER = new THREE.Vector2(26, 16);

export interface CloudCluster {
  group: THREE.Group;
  speed: number;
  baseX: number;
  baseZ: number;
}

export function riverCenterZ(x: number): number {
  return 62 + Math.sin(x * 0.042) * 8.5;
}

export function groundHeightAt(x: number, z: number): number {
  const distFromOrigin = Math.hypot(x, z);
  const flatFactor = THREE.MathUtils.smoothstep(distFromOrigin, 30, 68);

  let rollingHills =
    Math.sin(x * 0.04) * Math.cos(z * 0.04) * 3.8 +
    Math.sin(x * 0.095 + z * 0.075) * 1.05;

  // Flatten local clearings for Willowbrook Village, Windmill Hill, and Pinecrest Lookout
  const villageDist = Math.hypot(x - 2, z - 96);
  const villageFlat = 1 - THREE.MathUtils.smoothstep(villageDist, 14, 28);
  const windmillDist = Math.hypot(x + 56, z + 86);
  const windmillFlat = 1 - THREE.MathUtils.smoothstep(windmillDist, 9, 20);
  const pinecrestDist = Math.hypot(x - 88, z + 34);
  const pinecrestFlat = 1 - THREE.MathUtils.smoothstep(pinecrestDist, 9, 20);
  const clearingMask = Math.max(villageFlat, windmillFlat, pinecrestFlat);
  rollingHills *= 1 - clearingMask * 0.72;

  // Gentle elevation boost for Windmill overlook & Pinecrest woods
  const overlookLift = windmillFlat * 2.8 + pinecrestFlat * 2.1;

  // Scenic countryside mountain ridge outside expanded playable valley
  const rimFactor = THREE.MathUtils.smoothstep(distFromOrigin, 128, 178);
  const ridge = rimFactor * (18 + Math.sin(x * 0.075) * 4.8 + Math.cos(z * 0.075) * 4.8);

  // Pond basin dip
  const pondDist = Math.hypot(x - POND_CENTER.x, z - POND_CENTER.y);
  const pondDip = -1.75 * Math.exp(-(pondDist * pondDist) / 68);

  // Winding countryside river channel (carved cleanly across southern valley)
  const rDist = Math.abs(z - riverCenterZ(x));
  const riverDip = -2.45 * Math.exp(-(rDist * rDist) / 36);

  return flatFactor * rollingHills + overlookLift + ridge + pondDip + riverDip;
}

export function walkableHeightAt(x: number, z: number): number {
  const g = groundHeightAt(x, z);
  // Timber River Bridge deck spanning x in [-3.4, 3.4], z in [50, 74]
  if (Math.abs(x) <= 3.35 && z >= 50.0 && z <= 74.0) {
    const deckY = 1.25;
    if (z >= 54.0 && z <= 70.0) {
      return Math.max(g, deckY);
    }
    if (z < 54.0) {
      const t = (z - 50.0) / 4.0;
      const startY = groundHeightAt(x, 50.0);
      return Math.max(g, THREE.MathUtils.lerp(startY, deckY, t));
    }
    const t = (74.0 - z) / 4.0;
    const endY = groundHeightAt(x, 74.0);
    return Math.max(g, THREE.MathUtils.lerp(endY, deckY, t));
  }
  return g;
}

function distToSegment(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return Math.hypot(px - x1, pz - z1);
  const t = THREE.MathUtils.clamp(((px - x1) * dx + (pz - z1) * dz) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}

export function dirtRoadMask(x: number, z: number): number {
  // Natural winding ranch & open-world dirt roads
  const segments: Array<[number, number, number, number, number]> = [
    [-14, -6.5, 2, -2, 2.5],      // Farmhouse porch -> Central yard
    [2, -2, 16, -7.5, 2.5],        // Central yard -> Red barn
    [2, -2, 1.5, 16, 2.4],         // Central yard -> South ranch lane
    [1.5, 16, -15, 17, 2.2],       // Lane -> Horse stable & corral gate
    [1.5, 12, 18, 14, 2.1],        // Lane -> Springwater pond
    [1.5, 16, 2, 52, 2.6],         // Countryside road -> Timber River Bridge
    [2, 72, 2, 96, 2.9],           // Bridge -> Willowbrook Village Market Square
    [-10, 96, 14, 96, 3.0],        // Willowbrook Village Market cross-street
    [2, -2, 2, -48, 2.3],          // North trail behind ranch
    [2, -48, -56, -86, 2.4],       // Northwest scenic trail -> Old Windmill Hill
    [16, -7.5, 52, -18, 2.3],      // East trail past Barn
    [52, -18, 88, -34, 2.4],       // East trail -> Pinecrest Lookout
  ];

  let best = 0;
  for (const [x1, z1, x2, z2, width] of segments) {
    const wobble = Math.sin(x * 0.14 + z * 0.11) * 0.45;
    const d = distToSegment(x + wobble, z - wobble * 0.5, x1, z1, x2, z2);
    if (d < width) {
      const m = 1 - THREE.MathUtils.smoothstep(d, width * 0.35, width);
      if (m > best) best = m;
    }
  }
  return best;
}

export function buildTerrain(
  scene: THREE.Scene,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): { waterMesh: THREE.Mesh; riverMesh: THREE.Mesh } {
  const segments = 160;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const grassVibrant = new THREE.Color('#68bc47');
  const grassSunlit = new THREE.Color('#83cf52');
  const grassDeep = new THREE.Color('#47943b');
  const dirtRoad = new THREE.Color('#cfa06b');
  const dirtCenter = new THREE.Color('#dfba89');
  const pondSand = new THREE.Color('#cfb37e');
  const villageCobble = new THREE.Color('#c8baa3');
  const ridgeSlate = new THREE.Color('#6d8c6a');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    const meadowWave = 0.5 + 0.5 * Math.sin(x * 0.065 + z * 0.055);
    tmpColor.copy(grassVibrant).lerp(grassSunlit, meadowWave);

    const road = dirtRoadMask(x, z);
    if (road > 0.02) {
      tmpColor.lerp(dirtRoad, road * 0.88);
      if (road > 0.65) {
        tmpColor.lerp(dirtCenter, (road - 0.65) * 0.9);
      }
    }

    // Willowbrook Village Market Plaza cobble tint
    const vDist = Math.hypot(x - 2, z - 96);
    if (vDist < 14) {
      const plaza = 1 - THREE.MathUtils.smoothstep(vDist, 7.5, 14);
      tmpColor.lerp(villageCobble, plaza * 0.72);
    }

    const pondDist = Math.hypot(x - POND_CENTER.x, z - POND_CENTER.y);
    if (pondDist < 9.8) {
      const bank = 1 - THREE.MathUtils.smoothstep(pondDist, 5.2, 9.8);
      tmpColor.lerp(pondSand, bank * 0.88);
    }

    const rDist = Math.abs(z - riverCenterZ(x));
    if (rDist < 9.5) {
      const bank = 1 - THREE.MathUtils.smoothstep(rDist, 4.8, 9.5);
      tmpColor.lerp(pondSand, bank * 0.85);
    }

    if (y > 2.0) {
      const hBlend = THREE.MathUtils.clamp((y - 2.0) / 5.5, 0, 1);
      tmpColor.lerp(grassDeep, hBlend * 0.68);
    }
    if (y > 10.5) {
      const rBlend = THREE.MathUtils.clamp((y - 10.5) / 6.5, 0, 1);
      tmpColor.lerp(ridgeSlate, rBlend * 0.78);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const detailTex = createGrassDetailTexture(maxAnisotropy);
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTex,
    roughness: 0.9,
    metalness: 0.0,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  disposables.push(geo, detailTex, terrainMat);

  // Shimmering turquoise-blue pond water surface
  const waterGeo = new THREE.CircleGeometry(8.2, 36);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2cb3de',
    roughness: 0.12,
    metalness: 0.14,
    transparent: true,
    opacity: 0.86,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(POND_CENTER.x, -0.32, POND_CENTER.y);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // Winding turquoise river ribbon crossing the southern valley
  const riverGeo = new THREE.PlaneGeometry(WORLD_SIZE, 13.5, 96, 4);
  riverGeo.rotateX(-Math.PI / 2);
  const rPos = riverGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i);
    const rzLocal = rPos.getZ(i);
    rPos.setZ(i, riverCenterZ(rx) + rzLocal);
  }
  riverGeo.computeVertexNormals();
  const riverMesh = new THREE.Mesh(riverGeo, waterMat);
  riverMesh.position.y = -0.38;
  riverMesh.receiveShadow = true;
  scene.add(riverMesh);
  disposables.push(riverGeo);

  return { waterMesh, riverMesh };
}

export function buildFluffyClouds(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>
): CloudCluster[] {
  const clouds: CloudCluster[] = [];
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#e6f3ff',
    emissiveIntensity: 0.25,
    roughness: 0.95,
    flatShading: true,
  });
  disposables.push(puffGeo, cloudMat);

  let seed = 707;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 22; i++) {
    const group = new THREE.Group();
    const cx = (rand() - 0.5) * 320;
    const cz = (rand() - 0.5) * 320;
    const cy = 40 + rand() * 18;
    group.position.set(cx, cy, cz);

    const puffCount = 4 + Math.floor(rand() * 3);
    for (let p = 0; p < puffCount; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      const scale = 2.8 + rand() * 2.9;
      puff.scale.set(scale * 1.35, scale * 0.72, scale * 1.05);
      puff.position.set((p - puffCount * 0.5) * 3.1, (rand() - 0.3) * 1.2, (rand() - 0.5) * 2.2);
      group.add(puff);
    }

    scene.add(group);
    clouds.push({
      group,
      speed: 0.85 + rand() * 1.15,
      baseX: cx,
      baseZ: cz,
    });
  }

  return clouds;
}

export function buildInstancedNature(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>
): void {
  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  const isClearing = (x: number, z: number): boolean => {
    if (Math.hypot(x - POND_CENTER.x, z - POND_CENTER.y) < 12) return true;
    if (Math.abs(z - riverCenterZ(x)) < 10.5) return true;
    if (Math.hypot(x - 2, z - 96) < 23) return true; // Willowbrook Village
    if (Math.hypot(x + 56, z + 86) < 14) return true; // Old Windmill Hill
    if (Math.hypot(x - 88, z + 34) < 13) return true; // Pinecrest Lookout
    return false;
  };

  // 1. Dense Stylized 3-Tier Pine Forest (InstancedMesh)
  const pinePositions: Array<{ x: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 310; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 38 + rand() * 124;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (isClearing(x, z)) continue;
    if (dirtRoadMask(x, z) > 0.18) continue;
    pinePositions.push({
      x,
      z,
      scale: 0.85 + rand() * 0.58,
      rot: rand() * Math.PI * 2,
    });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.4, 2.5, 6);
  trunkGeo.translate(0, 1.25, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#754b2c', roughness: 0.92, flatShading: true });

  const tier1Geo = new THREE.ConeGeometry(2.1, 2.7, 7);
  tier1Geo.translate(0, 3.0, 0);
  const tier2Geo = new THREE.ConeGeometry(1.6, 2.4, 7);
  tier2Geo.translate(0, 4.4, 0);
  const tier3Geo = new THREE.ConeGeometry(1.05, 2.0, 7);
  tier3Geo.translate(0, 5.7, 0);

  const pineMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84, flatShading: true });

  const pCount = pinePositions.length;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pCount);
  const tier1 = new THREE.InstancedMesh(tier1Geo, pineMat, pCount);
  const tier2 = new THREE.InstancedMesh(tier2Geo, pineMat, pCount);
  const tier3 = new THREE.InstancedMesh(tier3Geo, pineMat, pCount);

  trunks.castShadow = true;
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  tier2.castShadow = true;
  tier3.castShadow = true;

  const pinePalette = ['#2d7533', '#38873c', '#26692f', '#429642'];
  pinePositions.forEach((tp, idx) => {
    const y = groundHeightAt(tp.x, tp.z);
    dummy.position.set(tp.x, y - 0.1, tp.z);
    dummy.rotation.set(0, tp.rot, 0);
    dummy.scale.setScalar(tp.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    tier1.setMatrixAt(idx, dummy.matrix);
    tier2.setMatrixAt(idx, dummy.matrix);
    tier3.setMatrixAt(idx, dummy.matrix);

    cTmp.set(pinePalette[idx % pinePalette.length]);
    tier1.setColorAt(idx, cTmp);
    cTmp.offsetHSL(0.01, 0.02, 0.05);
    tier2.setColorAt(idx, cTmp);
    cTmp.offsetHSL(0.01, 0.02, 0.06);
    tier3.setColorAt(idx, cTmp);
  });

  [trunks, tier1, tier2, tier3].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    scene.add(m);
  });
  disposables.push(trunkGeo, trunkMat, tier1Geo, tier2Geo, tier3Geo, pineMat);

  // 2. Lush Stylized Bushes & Shrubs (InstancedMesh)
  const bushPositions: Array<{ x: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 130; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 14 + rand() * 116;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (dirtRoadMask(x, z) > 0.15) continue;
    if (isClearing(x, z)) continue;
    if (Math.abs(x + 15) < 7 && Math.abs(z + 13) < 6) continue;
    if (Math.abs(x - 17) < 7.5 && Math.abs(z + 15) < 7.5) continue;
    if (Math.abs(x + 19) < 6 && Math.abs(z - 15) < 5) continue;
    bushPositions.push({ x, z, scale: 0.7 + rand() * 0.65, rot: rand() * Math.PI * 2 });
  }

  const bushGeo = new THREE.DodecahedronGeometry(0.75, 0);
  const bushMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86, flatShading: true });
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushPositions.length);
  bushes.castShadow = true;
  bushes.receiveShadow = true;

  const bushPalette = ['#4da642', '#5cb84d', '#43963c', '#69c452'];
  bushPositions.forEach((bp, idx) => {
    const y = groundHeightAt(bp.x, bp.z);
    dummy.position.set(bp.x, y + 0.32 * bp.scale, bp.z);
    dummy.rotation.set(0, bp.rot, 0);
    dummy.scale.set(bp.scale * 1.25, bp.scale * 0.85, bp.scale * 1.15);
    dummy.updateMatrix();
    bushes.setMatrixAt(idx, dummy.matrix);
    cTmp.set(bushPalette[idx % bushPalette.length]);
    bushes.setColorAt(idx, cTmp);
  });
  bushes.instanceMatrix.needsUpdate = true;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  bushes.computeBoundingSphere();
  scene.add(bushes);
  disposables.push(bushGeo, bushMat);

  // 3. Colorful Wildflower Clusters in Open Meadows (InstancedMesh)
  const flowerCount = 220;
  const flowerGeo = new THREE.DodecahedronGeometry(0.16, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, flatShading: true });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerColors = ['#ffe047', '#fff8e7', '#ff7b54', '#ffd166', '#c084fc'];

  let placed = 0;
  for (let i = 0; i < flowerCount * 2 && placed < flowerCount; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 8 + rand() * 112;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (dirtRoadMask(x, z) > 0.15) continue;
    if (Math.hypot(x - POND_CENTER.x, z - POND_CENTER.y) < 9.2) continue;
    if (Math.abs(z - riverCenterZ(x)) < 9.0) continue;
    const y = groundHeightAt(x, z);
    dummy.position.set(x, y + 0.12, z);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.setScalar(0.8 + rand() * 0.7);
    dummy.updateMatrix();
    flowers.setMatrixAt(placed, dummy.matrix);
    cTmp.set(flowerColors[placed % flowerColors.length]);
    flowers.setColorAt(placed, cTmp);
    placed++;
  }
  flowers.count = placed;
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  flowers.computeBoundingSphere();
  scene.add(flowers);
  disposables.push(flowerGeo, flowerMat);

  // 4. Stylized Low-Poly Boulders (InstancedMesh)
  const rockCount = 68;
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  let rockPlaced = 0;
  for (let i = 0; i < rockCount * 2 && rockPlaced < rockCount; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 26 + rand() * 114;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (dirtRoadMask(x, z) > 0.15 || isClearing(x, z)) continue;
    const y = groundHeightAt(x, z);
    dummy.position.set(x, y + 0.25, z);
    dummy.rotation.set(rand() * 2, rand() * 3, rand() * 2);
    dummy.scale.set(0.7 + rand() * 0.9, 0.5 + rand() * 0.6, 0.7 + rand() * 0.9);
    dummy.updateMatrix();
    rocks.setMatrixAt(rockPlaced, dummy.matrix);
    cTmp.set(rockPlaced % 2 === 0 ? '#979c95' : '#82867e');
    rocks.setColorAt(rockPlaced, cTmp);
    rockPlaced++;
  }
  rocks.count = rockPlaced;
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  scene.add(rocks);
  disposables.push(rockGeo, rockMat);
}
