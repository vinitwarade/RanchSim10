import * as THREE from 'three';
import { groundHeightAt } from './terrain';
import { createRoofShingleTexture, createWoodPlankTexture } from './textures';
import type { BoxCollider, InteractableTarget } from './types';

export interface OpenWorldVisuals {
  windmillSails: THREE.Group;
  rainPoints: THREE.Points;
  rainPositions: Float32Array;
}

export function buildOpenWorldExpansion(
  scene: THREE.Scene,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
  colliders: BoxCollider[],
  interactables: InteractableTarget[]
): OpenWorldVisuals {
  const plankTex = createWoodPlankTexture('#a46a3e', '#5e371b', maxAnisotropy, 2, 2);
  const creamTex = createWoodPlankTexture('#faf1db', '#d6c4a3', maxAnisotropy, 2, 2);
  const redWoodTex = createWoodPlankTexture('#c83b2d', '#751f17', maxAnisotropy, 2, 2);
  const terraRoofTex = createRoofShingleTexture('#be4a37', '#612217', maxAnisotropy);
  const blueRoofTex = createRoofShingleTexture('#3d6282', '#1f3345', maxAnisotropy);

  const plankMat = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.84 });
  const creamMat = new THREE.MeshStandardMaterial({ map: creamTex, roughness: 0.86 });
  const redWoodMat = new THREE.MeshStandardMaterial({ map: redWoodTex, roughness: 0.82 });
  const terraRoofMat = new THREE.MeshStandardMaterial({ map: terraRoofTex, roughness: 0.74 });
  const blueRoofMat = new THREE.MeshStandardMaterial({ map: blueRoofTex, roughness: 0.74 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8f6f0', roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#918a7f', roughness: 0.92, flatShading: true });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#ffebad',
    emissive: '#ffbe4f',
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  const waterMat = new THREE.MeshStandardMaterial({ color: '#3bc2eb', roughness: 0.14 });
  const canvasSailMat = new THREE.MeshStandardMaterial({ color: '#f7efe0', roughness: 0.88 });
  const jacketBlueMat = new THREE.MeshStandardMaterial({ color: '#326391', roughness: 0.8 });
  const dressWarmMat = new THREE.MeshStandardMaterial({ color: '#d45a3d', roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f1be97', roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#422a1b', roughness: 0.86 });

  disposables.push(
    plankTex,
    creamTex,
    redWoodTex,
    terraRoofTex,
    blueRoofTex,
    plankMat,
    creamMat,
    redWoodMat,
    terraRoofMat,
    blueRoofMat,
    whiteMat,
    stoneMat,
    glowMat,
    waterMat,
    canvasSailMat,
    jacketBlueMat,
    dressWarmMat,
    skinMat,
    hairMat
  );

  const registerBox = (id: string, cx: number, cz: number, w: number, d: number) => {
    colliders.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };

  const addBoxTo = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    disposables.push(g);
    return m;
  };

  // =========================================================================
  // 1. RANCH MISSION NOTICEBOARD (-6.8, 3.5)
  // =========================================================================
  {
    const nx = -6.8;
    const nz = 3.5;
    const ny = groundHeightAt(nx, nz);
    const board = new THREE.Group();
    board.position.set(nx, ny, nz);
    board.rotation.y = 0.45;
    addBoxTo(board, 0.18, 2.0, 0.18, -0.85, 1.0, 0, plankMat);
    addBoxTo(board, 0.18, 2.0, 0.18, 0.85, 1.0, 0, plankMat);
    addBoxTo(board, 1.9, 1.15, 0.14, 0, 1.45, 0, plankMat);
    addBoxTo(board, 1.65, 0.92, 0.16, 0, 1.45, 0.02, creamMat, false);
    addBoxTo(board, 2.15, 0.18, 0.42, 0, 2.12, 0, terraRoofMat);
    // Pinned colorful mission notes
    addBoxTo(board, 0.42, 0.34, 0.04, -0.42, 1.56, 0.11, whiteMat, false);
    addBoxTo(board, 0.42, 0.34, 0.04, 0.12, 1.48, 0.11, glowMat, false);
    addBoxTo(board, 0.36, 0.32, 0.04, 0.56, 1.35, 0.11, whiteMat, false);
    scene.add(board);
    registerBox('mission_board_ranch', nx, nz, 2.0, 0.8);
    interactables.push({
      id: 'mission_board',
      title: 'Ranch Mission Board',
      subtitle: 'Stage 7 Objectives & Map',
      description: 'Check active valley missions, claim coin rewards, and view the open-world map.',
      soundType: 'wood',
      position: new THREE.Vector3(nx, ny, nz),
      radius: 3.4,
      actionLabel: 'View Missions & Map',
    });
  }

  // =========================================================================
  // 2. TIMBER RIVER BRIDGE (0, 62) — Walkable/Driveable over River
  // =========================================================================
  {
    const bridge = new THREE.Group();
    bridge.position.set(0, 0, 62);

    // Stone bridge piers
    for (const pz of [-8.2, -3.0, 3.0, 8.2]) {
      for (const px of [-3.1, 3.1]) {
        addBoxTo(bridge, 1.1, 2.8, 1.1, px, -0.1, pz, stoneMat);
      }
    }

    // Bridge deck & approach ramps
    addBoxTo(bridge, 6.8, 0.32, 16.4, 0, 1.1, 0, plankMat);
    const rampN = addBoxTo(bridge, 6.8, 0.28, 4.4, 0, 0.68, -10.1, plankMat);
    rampN.rotation.x = 0.22;
    const rampS = addBoxTo(bridge, 6.8, 0.28, 4.4, 0, 0.68, 10.1, plankMat);
    rampS.rotation.x = -0.22;

    // White & timber side railings (colliders keep players from falling off sides)
    for (const rx of [-3.3, 3.3]) {
      addBoxTo(bridge, 0.18, 0.14, 16.4, rx, 2.15, 0, whiteMat);
      addBoxTo(bridge, 0.16, 0.12, 16.4, rx, 1.65, 0, plankMat);
      for (let pz = -8; pz <= 8; pz += 3.2) {
        addBoxTo(bridge, 0.24, 1.2, 0.24, rx, 1.75, pz, whiteMat);
      }
    }
    scene.add(bridge);
    registerBox('bridge_rail_w', -3.4, 62, 0.5, 16.4);
    registerBox('bridge_rail_e', 3.4, 62, 0.5, 16.4);
  }

  // =========================================================================
  // 3. WILLOWBROOK VILLAGE & COUNTRY MARKET (2, 96)
  // =========================================================================
  {
    const buildCottage = (cx: number, cz: number, yaw: number, roofMat: THREE.Material) => {
      const cy = groundHeightAt(cx, cz);
      const grp = new THREE.Group();
      grp.position.set(cx, cy, cz);
      grp.rotation.y = yaw;
      addBoxTo(grp, 6.6, 0.45, 5.4, 0, 0.22, 0, stoneMat);
      addBoxTo(grp, 6.2, 2.8, 5.0, 0, 1.8, 0, creamMat);
      const rShape = new THREE.Shape();
      rShape.moveTo(-3.6, 0);
      rShape.lineTo(0, 2.0);
      rShape.lineTo(3.6, 0);
      rShape.closePath();
      const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: 5.8, bevelEnabled: false });
      rGeo.translate(0, 3.2, -2.9);
      const rMesh = new THREE.Mesh(rGeo, roofMat);
      rMesh.castShadow = true;
      rMesh.receiveShadow = true;
      grp.add(rMesh);
      disposables.push(rGeo);
      addBoxTo(grp, 0.75, 2.2, 0.75, 1.8, 4.2, -0.8, stoneMat);
      addBoxTo(grp, 1.05, 1.9, 0.14, 0, 1.25, 2.52, plankMat);
      addBoxTo(grp, 0.95, 0.9, 0.12, -1.8, 1.85, 2.52, glowMat, false);
      addBoxTo(grp, 0.95, 0.9, 0.12, 1.8, 1.85, 2.52, glowMat, false);
      scene.add(grp);
      registerBox(`village_cottage_${cx}_${cz}`, cx, cz, 6.6, 5.6);
    };

    buildCottage(-14, 108, 0.35, terraRoofMat);
    buildCottage(17, 107, -0.35, blueRoofMat);
    buildCottage(19, 86, -1.25, terraRoofMat);

    // Village General Store & Market Stalls (-11, 90)
    const sx = -11;
    const sz = 90;
    const sy = groundHeightAt(sx, sz);
    const store = new THREE.Group();
    store.position.set(sx, sy, sz);
    store.rotation.y = 0.55;
    addBoxTo(store, 7.2, 0.45, 5.4, 0, 0.22, 0, stoneMat);
    addBoxTo(store, 6.8, 3.1, 5.0, 0, 1.95, 0, redWoodMat);
    addBoxTo(store, 7.6, 0.28, 5.8, 0, 3.62, 0, terraRoofMat);
    addBoxTo(store, 6.2, 0.2, 2.2, 0, 2.85, 3.3, whiteMat);
    const awning = addBoxTo(store, 6.0, 0.14, 2.0, 0, 2.95, 3.35, terraRoofMat);
    awning.rotation.x = 0.22;
    addBoxTo(store, 1.8, 0.9, 0.8, -1.6, 0.65, 3.2, plankMat);
    addBoxTo(store, 1.8, 0.9, 0.8, 1.6, 0.65, 3.2, plankMat);
    scene.add(store);
    registerBox('village_store', sx, sz, 7.4, 6.0);

    // Mayor Evelyn NPC beside Market Store
    const mx = -7.6;
    const mz = 93.4;
    const my = groundHeightAt(mx, mz);
    const mayor = new THREE.Group();
    mayor.position.set(mx, my, mz);
    mayor.rotation.y = 0.6;
    addBoxTo(mayor, 0.44, 0.72, 0.28, 0, 0.55, 0, dressWarmMat);
    addBoxTo(mayor, 0.42, 0.52, 0.26, 0, 1.12, 0, jacketBlueMat);
    addBoxTo(mayor, 0.3, 0.3, 0.3, 0, 1.56, 0, skinMat);
    addBoxTo(mayor, 0.34, 0.14, 0.34, 0, 1.74, 0, hairMat);
    scene.add(mayor);
    interactables.push({
      id: 'village_market',
      title: 'Willowbrook Country Market',
      subtitle: 'Mayor Evelyn · Village Exchange',
      description: 'Sell ranch produce & crops directly to Willowbrook villagers or browse livestock & upgrades.',
      soundType: 'coin',
      position: new THREE.Vector3(mx, my, mz),
      radius: 4.0,
      actionLabel: 'Open Village Market',
    });

    // Village Stone Plaza Fountain (2, 96)
    const fx = 2;
    const fz = 96;
    const fy = groundHeightAt(fx, fz);
    const fountain = new THREE.Group();
    fountain.position.set(fx, fy, fz);
    const rimGeo = new THREE.CylinderGeometry(2.6, 2.8, 0.65, 12);
    const rim = new THREE.Mesh(rimGeo, stoneMat);
    rim.position.y = 0.32;
    rim.castShadow = true;
    rim.receiveShadow = true;
    const poolGeo = new THREE.CylinderGeometry(2.2, 2.2, 0.12, 12);
    const pool = new THREE.Mesh(poolGeo, waterMat);
    pool.position.y = 0.58;
    const colGeo = new THREE.CylinderGeometry(0.45, 0.6, 2.1, 8);
    const col = new THREE.Mesh(colGeo, stoneMat);
    col.position.y = 1.15;
    col.castShadow = true;
    fountain.add(rim, pool, col);
    disposables.push(rimGeo, poolGeo, colGeo);
    scene.add(fountain);
    registerBox('village_fountain', fx, fz, 5.2, 5.2);

    // Village Noticeboard (9.5, 92.5)
    const vbx = 9.5;
    const vbz = 92.5;
    const vby = groundHeightAt(vbx, vbz);
    const vBoard = new THREE.Group();
    vBoard.position.set(vbx, vby, vbz);
    vBoard.rotation.y = -0.5;
    addBoxTo(vBoard, 0.16, 1.9, 0.16, -0.8, 0.95, 0, plankMat);
    addBoxTo(vBoard, 0.16, 1.9, 0.16, 0.8, 0.95, 0, plankMat);
    addBoxTo(vBoard, 1.8, 1.1, 0.14, 0, 1.4, 0, plankMat);
    addBoxTo(vBoard, 1.55, 0.85, 0.16, 0, 1.4, 0.02, creamMat, false);
    addBoxTo(vBoard, 2.0, 0.16, 0.36, 0, 2.02, 0, blueRoofMat);
    scene.add(vBoard);
    registerBox('mission_board_village', vbx, vbz, 1.9, 0.8);
    interactables.push({
      id: 'village_noticeboard',
      title: 'Willowbrook Noticeboard',
      subtitle: 'Village Orders & Valley Map',
      description: 'Check valley missions, claim rewards, or track your location across the countryside.',
      soundType: 'wood',
      position: new THREE.Vector3(vbx, vby, vbz),
      radius: 3.6,
      actionLabel: 'Open Missions & Map',
    });
  }

  // =========================================================================
  // 4. OLD COUNTRYSIDE WINDMILL (-56, -86) WITH ROTATING SAILS
  // =========================================================================
  let windmillSails = new THREE.Group();
  {
    const wx = -56;
    const wz = -86;
    const wy = groundHeightAt(wx, wz);
    const wm = new THREE.Group();
    wm.position.set(wx, wy, wz);
    wm.rotation.y = 0.52;

    const baseGeo = new THREE.CylinderGeometry(3.1, 3.6, 2.6, 10);
    const base = new THREE.Mesh(baseGeo, stoneMat);
    base.position.y = 1.3;
    base.castShadow = true;
    base.receiveShadow = true;

    const towerGeo = new THREE.CylinderGeometry(2.1, 3.0, 8.2, 10);
    const tower = new THREE.Mesh(towerGeo, creamMat);
    tower.position.y = 6.7;
    tower.castShadow = true;
    tower.receiveShadow = true;

    const roofGeo = new THREE.ConeGeometry(2.65, 2.9, 10);
    const roof = new THREE.Mesh(roofGeo, terraRoofMat);
    roof.position.y = 12.2;
    roof.castShadow = true;

    wm.add(base, tower, roof);
    disposables.push(baseGeo, towerGeo, roofGeo);
    addBoxTo(wm, 1.1, 1.9, 0.25, 0, 1.0, 3.2, plankMat);

    // Hub + 4 Rotating Sails
    windmillSails = new THREE.Group();
    windmillSails.position.set(0, 9.6, 2.35);
    addBoxTo(windmillSails, 0.45, 0.45, 0.8, 0, 0, 0.2, plankMat);

    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      addBoxTo(arm, 0.16, 4.8, 0.12, 0, 2.4, 0.32, plankMat);
      addBoxTo(arm, 0.95, 3.4, 0.06, 0.56, 2.95, 0.36, canvasSailMat);
      windmillSails.add(arm);
    }

    wm.add(windmillSails);
    scene.add(wm);
    registerBox('old_windmill', wx, wz, 6.8, 6.8);
    interactables.push({
      id: 'windmill_landmark',
      title: 'Old Windmill Hill',
      subtitle: 'Countryside Landmark',
      description: 'An old stone grain windmill overlooking Grandpa’s valley and the northern meadows.',
      soundType: 'wood',
      position: new THREE.Vector3(wx, wy, wz + 4.4),
      radius: 4.8,
      actionLabel: 'Inspect Windmill',
    });
  }

  // =========================================================================
  // 5. PINECREST LOOKOUT & TIMBER MILL (88, -34)
  // =========================================================================
  {
    const px = 88;
    const pz = -34;
    const py = groundHeightAt(px, pz);
    const outpost = new THREE.Group();
    outpost.position.set(px, py, pz);
    outpost.rotation.y = -0.9;

    addBoxTo(outpost, 5.4, 0.45, 4.4, 0, 0.22, 0, stoneMat);
    addBoxTo(outpost, 5.0, 2.7, 4.0, 0, 1.75, 0, plankMat);
    addBoxTo(outpost, 5.8, 0.26, 4.8, 0, 3.25, 0, blueRoofMat);
    addBoxTo(outpost, 1.0, 0.9, 0.12, -1.3, 1.8, 2.02, glowMat, false);
    addBoxTo(outpost, 1.0, 0.9, 0.12, 1.3, 1.8, 2.02, glowMat, false);

    // Timber Lookout Tower beside cabin
    for (const tx of [-1.4, 1.4]) {
      for (const tz of [-1.4, 1.4]) {
        addBoxTo(outpost, 0.24, 6.8, 0.24, tx + 5.2, 3.4, tz, plankMat);
      }
    }
    addBoxTo(outpost, 3.4, 0.24, 3.4, 5.2, 5.4, 0, plankMat);
    addBoxTo(outpost, 3.6, 0.22, 3.6, 5.2, 7.0, 0, terraRoofMat);

    // Stacked timber logs
    const logGeo = new THREE.CylinderGeometry(0.32, 0.34, 3.4, 8);
    logGeo.rotateZ(Math.PI / 2);
    for (let l = 0; l < 3; l++) {
      const m = new THREE.Mesh(logGeo, plankMat);
      m.position.set(-4.6, 0.35 + (l === 2 ? 0.52 : 0), l === 2 ? 0 : l === 0 ? -0.36 : 0.36);
      m.castShadow = true;
      outpost.add(m);
    }
    disposables.push(logGeo);

    scene.add(outpost);
    registerBox('pinecrest_cabin', px, pz, 6.5, 5.5);
    interactables.push({
      id: 'pinecrest_landmark',
      title: 'Pinecrest Lookout & Mill',
      subtitle: 'Eastern Forest Ridge',
      description: 'Ranger lookout tower and timber yard perched along the eastern pine ridge.',
      soundType: 'wood',
      position: new THREE.Vector3(px - 2.5, py, pz + 3.2),
      radius: 4.8,
      actionLabel: 'Inspect Lookout',
    });
  }

  // =========================================================================
  // 6. DIRECTIONAL COUNTRYSIDE SIGNPOSTS
  // =========================================================================
  const buildSignpost = (sx: number, sz: number, yaw: number) => {
    const sy = groundHeightAt(sx, sz);
    const post = new THREE.Group();
    post.position.set(sx, sy, sz);
    post.rotation.y = yaw;
    addBoxTo(post, 0.16, 2.2, 0.16, 0, 1.1, 0, plankMat);
    addBoxTo(post, 1.35, 0.28, 0.1, 0.35, 1.9, 0.08, whiteMat);
    addBoxTo(post, 1.25, 0.28, 0.1, -0.32, 1.5, -0.08, whiteMat);
    scene.add(post);
  };
  buildSignpost(5.2, 38, 0.1);
  buildSignpost(-4.5, -24, 0.65);
  buildSignpost(28, -11, -0.45);

  // =========================================================================
  // 7. DYNAMIC COUNTRY RAIN PARTICLES (Stage 7 Weather System)
  // =========================================================================
  const rainCount = 650;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 44;
    rainPositions[i * 3 + 1] = Math.random() * 22;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: '#cde9ff',
    size: 0.18,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  rainPoints.frustumCulled = false;
  scene.add(rainPoints);
  disposables.push(rainGeo, rainMat);

  return { windmillSails, rainPoints, rainPositions };
}
