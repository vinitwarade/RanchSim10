import * as THREE from 'three';
import { groundHeightAt } from './terrain';
import {
  createContactShadowTexture,
  createRoofShingleTexture,
  createWoodPlankTexture,
} from './textures';
import type { BoxCollider, InteractableTarget } from './types';

export interface PlayerRig {
  root: THREE.Group;
  visual: THREE.Group;
  headGroup: THREE.Group;
  torsoGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  shadowPlane: THREE.Mesh;
}

export interface HorseRig {
  root: THREE.Group;
  visual: THREE.Group;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  flLegPivot: THREE.Group;
  frLegPivot: THREE.Group;
  blLegPivot: THREE.Group;
  brLegPivot: THREE.Group;
  saddleSeat: THREE.Object3D;
  shadowPlane: THREE.Mesh;
}

export function buildPlayerCharacter(
  disposables: Array<{ dispose: () => void }>
): PlayerRig {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.1, 1.1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);
  disposables.push(shadowTex, shadowGeo, shadowMat);

  const shirtMat = new THREE.MeshStandardMaterial({ color: '#d94832', roughness: 0.8 });
  const vestMat = new THREE.MeshStandardMaterial({ color: '#785034', roughness: 0.88 });
  const denimMat = new THREE.MeshStandardMaterial({ color: '#315b8a', roughness: 0.84 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f2c19b', roughness: 0.65 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#452a18', roughness: 0.4 });
  const hatMat = new THREE.MeshStandardMaterial({ color: '#946134', roughness: 0.84 });
  const hatBandMat = new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.45 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.25 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: '#f2bd3d', roughness: 0.22, metalness: 0.85 });

  disposables.push(
    shirtMat,
    vestMat,
    denimMat,
    skinMat,
    bootMat,
    hatMat,
    hatBandMat,
    eyeMat,
    buckleMat
  );

  // Legs with hip pivots
  const legGeo = new THREE.BoxGeometry(0.18, 0.46, 0.19);
  const bootGeo = new THREE.BoxGeometry(0.19, 0.16, 0.27);
  disposables.push(legGeo, bootGeo);

  const makeLeg = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.62, 0);
    const leg = new THREE.Mesh(legGeo, denimMat);
    leg.position.y = -0.23;
    leg.castShadow = true;
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.53, 0.04);
    boot.castShadow = true;
    pivot.add(leg, boot);
    visual.add(pivot);
    return pivot;
  };

  const leftLegPivot = makeLeg(-0.12);
  const rightLegPivot = makeLeg(0.12);

  // Torso + Vest + Belt
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.64, 0);
  visual.add(torsoGroup);

  const chestGeo = new THREE.BoxGeometry(0.46, 0.56, 0.27);
  const chest = new THREE.Mesh(chestGeo, shirtMat);
  chest.position.y = 0.28;
  chest.castShadow = true;

  const vestGeo = new THREE.BoxGeometry(0.48, 0.44, 0.29);
  const vest = new THREE.Mesh(vestGeo, vestMat);
  vest.position.set(0, 0.3, -0.01);
  vest.castShadow = true;

  const beltGeo = new THREE.BoxGeometry(0.47, 0.07, 0.28);
  const belt = new THREE.Mesh(beltGeo, hatBandMat);
  belt.position.y = 0.04;

  const buckleGeo = new THREE.BoxGeometry(0.11, 0.08, 0.04);
  const buckle = new THREE.Mesh(buckleGeo, buckleMat);
  buckle.position.set(0, 0.04, 0.14);

  torsoGroup.add(chest, vest, belt, buckle);
  disposables.push(chestGeo, vestGeo, beltGeo, buckleGeo);

  // Arms with shoulder pivots
  const armGeo = new THREE.BoxGeometry(0.14, 0.44, 0.15);
  const handGeo = new THREE.BoxGeometry(0.12, 0.11, 0.12);
  disposables.push(armGeo, handGeo);

  const makeArm = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.51, 0);
    const arm = new THREE.Mesh(armGeo, shirtMat);
    arm.position.y = -0.2;
    arm.castShadow = true;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.46;
    hand.castShadow = true;
    pivot.add(arm, hand);
    torsoGroup.add(pivot);
    return pivot;
  };

  const leftArmPivot = makeArm(-0.31);
  const rightArmPivot = makeArm(0.31);

  // Head + Rancher Hat
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.58, 0);
  torsoGroup.add(headGroup);

  const neckGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.1, 8);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 0.04;

  const headGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.22;
  head.castShadow = true;

  const eyeGeo = new THREE.BoxGeometry(0.05, 0.05, 0.03);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.07, 0.25, 0.16);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.07, 0.25, 0.16);

  const brimGeo = new THREE.CylinderGeometry(0.34, 0.36, 0.04, 12);
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.position.y = 0.38;
  brim.castShadow = true;

  const bandGeo = new THREE.CylinderGeometry(0.195, 0.2, 0.05, 10);
  const band = new THREE.Mesh(bandGeo, hatBandMat);
  band.position.y = 0.42;

  const crownGeo = new THREE.CylinderGeometry(0.15, 0.19, 0.17, 10);
  const crown = new THREE.Mesh(crownGeo, hatMat);
  crown.position.y = 0.49;
  crown.castShadow = true;

  headGroup.add(neck, head, eyeL, eyeR, brim, band, crown);
  disposables.push(neckGeo, headGeo, eyeGeo, brimGeo, bandGeo, crownGeo);

  return {
    root,
    visual,
    headGroup,
    torsoGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    shadowPlane,
  };
}

export function buildRanchEnvironment(
  scene: THREE.Scene,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): {
  colliders: BoxCollider[];
  interactables: InteractableTarget[];
  horseRig: HorseRig;
} {
  const colliders: BoxCollider[] = [];
  const interactables: InteractableTarget[] = [];
  let horseRig!: HorseRig;

  const registerBox = (id: string, cx: number, cz: number, w: number, d: number) => {
    colliders.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };

  // Vibrant stylized low-poly materials
  const barnWoodTex = createWoodPlankTexture('#cf3a2c', '#7a1f16', maxAnisotropy, 3, 2);
  const creamClapboardTex = createWoodPlankTexture('#fcf4e1', '#d6c4a3', maxAnisotropy, 3, 2);
  const darkWoodTex = createWoodPlankTexture('#855835', '#4c2e16', maxAnisotropy, 2, 2);
  const whiteFenceTex = createWoodPlankTexture('#f7f5ee', '#dbd6c8', maxAnisotropy, 1, 1);
  const shingleTex = createRoofShingleTexture('#b84434', '#5c1f16', maxAnisotropy);
  const slateShingleTex = createRoofShingleTexture('#4b5259', '#24282c', maxAnisotropy);

  const barnMat = new THREE.MeshStandardMaterial({ map: barnWoodTex, roughness: 0.82 });
  const houseWallMat = new THREE.MeshStandardMaterial({ map: creamClapboardTex, roughness: 0.84 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.86 });
  const whiteFenceMat = new THREE.MeshStandardMaterial({ map: whiteFenceTex, roughness: 0.72 });
  const houseRoofMat = new THREE.MeshStandardMaterial({ map: shingleTex, roughness: 0.74 });
  const barnRoofMat = new THREE.MeshStandardMaterial({ map: slateShingleTex, roughness: 0.68 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#948b7e', roughness: 0.92, flatShading: true });
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: '#fbf9f3', roughness: 0.72 });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe7a6',
    emissive: '#ffbd52',
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.1,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#adb6bf', roughness: 0.28, metalness: 0.78 });
  const hayMat = new THREE.MeshStandardMaterial({ color: '#ebbf49', roughness: 0.92 });
  const flowerBoxLeafMat = new THREE.MeshStandardMaterial({ color: '#459c3e', roughness: 0.85, flatShading: true });
  const flowerRedMat = new THREE.MeshStandardMaterial({ color: '#ff6448', roughness: 0.7, flatShading: true });
  const flowerYellowMat = new THREE.MeshStandardMaterial({ color: '#ffd94a', roughness: 0.7, flatShading: true });

  disposables.push(
    barnWoodTex,
    creamClapboardTex,
    darkWoodTex,
    whiteFenceTex,
    shingleTex,
    slateShingleTex,
    barnMat,
    houseWallMat,
    darkWoodMat,
    whiteFenceMat,
    houseRoofMat,
    barnRoofMat,
    stoneMat,
    whiteTrimMat,
    windowGlowMat,
    metalMat,
    hayMat,
    flowerBoxLeafMat,
    flowerRedMat,
    flowerYellowMat
  );

  // =========================================================================
  // 1. GRANDPA'S FARMHOUSE (-15, -13)
  // =========================================================================
  {
    const fx = -15;
    const fz = -13;
    const fy = groundHeightAt(fx, fz);
    const house = new THREE.Group();
    house.position.set(fx, fy, fz);

    const addBox = (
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
      house.add(m);
      disposables.push(g);
      return m;
    };

    // Stone Foundation + Timber Porch + Steps
    addBox(8.6, 0.5, 6.8, 0, 0.25, 0, stoneMat);
    addBox(9.2, 0.3, 2.4, 0, 0.15, 4.4, darkWoodMat);
    addBox(2.4, 0.16, 0.7, 0, 0.08, 5.85, stoneMat);

    // Crisp White Porch Columns & Railings
    for (const px of [-4.2, -1.6, 1.6, 4.2]) {
      addBox(0.24, 2.8, 0.24, px, 1.65, 5.35, whiteTrimMat);
    }
    addBox(2.6, 0.14, 0.14, -2.9, 1.05, 5.35, whiteTrimMat);
    addBox(2.6, 0.14, 0.14, 2.9, 1.05, 5.35, whiteTrimMat);

    // Cream Clapboard Walls + Corner Trim
    addBox(8.2, 3.3, 6.4, 0, 2.15, 0, houseWallMat);
    for (const cx of [-4.05, 4.05]) {
      for (const cz of [-3.15, 3.15]) {
        addBox(0.22, 3.32, 0.22, cx, 2.15, cz, whiteTrimMat);
      }
    }

    // Vibrant Red-Terracotta Pitched Roof
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-4.7, 0);
    roofShape.lineTo(0, 2.4);
    roofShape.lineTo(4.7, 0);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 7.4,
      bevelEnabled: false,
    });
    roofGeo.translate(0, 3.8, -3.7);
    const roofMesh = new THREE.Mesh(roofGeo, houseRoofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    house.add(roofMesh);
    disposables.push(roofGeo);

    // Porch awning
    const awning = addBox(9.4, 0.18, 2.7, 0, 3.05, 4.45, houseRoofMat);
    awning.rotation.x = 0.18;

    // Stone Chimney
    addBox(0.95, 2.6, 0.95, 2.7, 5.2, -1.2, stoneMat);

    // Front Door, Warm Windows & Colorful Flower Boxes
    addBox(1.25, 2.25, 0.14, 0, 1.45, 3.22, darkWoodMat);
    addBox(1.2, 1.1, 0.12, -2.5, 2.1, 3.22, windowGlowMat, false);
    addBox(1.2, 1.1, 0.12, 2.5, 2.1, 3.22, windowGlowMat, false);
    addBox(0.12, 1.1, 1.3, 4.12, 2.1, 0, windowGlowMat, false);
    addBox(0.12, 1.1, 1.3, -4.12, 2.1, 0, windowGlowMat, false);

    // Window flower boxes
    for (const wx of [-2.5, 2.5]) {
      addBox(1.35, 0.24, 0.34, wx, 1.42, 3.35, darkWoodMat);
      addBox(1.25, 0.18, 0.24, wx, 1.58, 3.35, flowerBoxLeafMat);
      addBox(0.22, 0.16, 0.18, wx - 0.35, 1.7, 3.35, flowerRedMat);
      addBox(0.22, 0.16, 0.18, wx, 1.72, 3.35, flowerYellowMat);
      addBox(0.22, 0.16, 0.18, wx + 0.35, 1.7, 3.35, flowerRedMat);
    }

    // Mailbox with red flag near dirt path
    addBox(0.14, 1.15, 0.14, 4.8, 0.58, 6.1, whiteTrimMat);
    addBox(0.32, 0.28, 0.55, 4.8, 1.22, 6.1, metalMat);
    addBox(0.06, 0.26, 0.08, 4.98, 1.36, 6.2, flowerRedMat);

    scene.add(house);
    registerBox('farmhouse', fx, fz + 0.5, 9.2, 8.6);
    interactables.push({
      id: 'farmhouse',
      title: "Grandpa's Farmhouse",
      subtitle: 'Inherited Homestead',
      description:
        'Your grandfather built this sunlit porch forty years ago. Inside awaits your ledger, bed for day/night rest, and ranch upgrade blueprints.',
      soundType: 'wood',
      position: new THREE.Vector3(fx, fy, fz + 5.8),
      radius: 4.5,
      actionLabel: 'Inspect Farmhouse',
    });
  }

  // =========================================================================
  // 2. VIBRANT RED WOODEN BARN + SILO + CHICKEN COOP (17, -15)
  // =========================================================================
  {
    const bx = 17;
    const bz = -15;
    const by = groundHeightAt(bx, bz);
    const barn = new THREE.Group();
    barn.position.set(bx, by, bz);

    const addPart = (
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
      barn.add(m);
      disposables.push(g);
      return m;
    };

    // Stone base + bright red barn walls + crisp white corner trim
    addPart(9.6, 0.6, 11.6, 0, 0.3, 0, stoneMat);
    addPart(9.2, 4.2, 11.2, 0, 2.7, 0, barnMat);
    for (const cx of [-4.55, 4.55]) {
      for (const cz of [-5.55, 5.55]) {
        addPart(0.26, 4.24, 0.26, cx, 2.7, cz, whiteTrimMat);
      }
    }

    // Gambrel Barn Roof + White Facia Trim
    const gShape = new THREE.Shape();
    gShape.moveTo(-5.1, 0);
    gShape.lineTo(-3.45, 2.15);
    gShape.lineTo(0, 3.3);
    gShape.lineTo(3.45, 2.15);
    gShape.lineTo(5.1, 0);
    gShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: 11.9, bevelEnabled: false });
    gGeo.translate(0, 4.8, -5.95);
    const gMesh = new THREE.Mesh(gGeo, barnRoofMat);
    gMesh.castShadow = true;
    gMesh.receiveShadow = true;
    barn.add(gMesh);
    disposables.push(gGeo);

    // Classic Red & White X-Braced Barn Doors + Hayloft Window
    addPart(3.4, 3.2, 0.22, 0, 1.9, 5.65, whiteTrimMat);
    addPart(3.0, 2.85, 0.24, 0, 1.9, 5.66, barnMat);
    addPart(0.16, 3.1, 0.28, 0, 1.9, 5.68, whiteTrimMat);
    addPart(3.3, 0.16, 0.28, 0, 3.4, 5.68, whiteTrimMat);
    // Diagonal white cross-braces
    const braceL = addPart(0.14, 2.95, 0.28, -0.78, 1.9, 5.69, whiteTrimMat);
    braceL.rotation.z = 0.5;
    const braceR = addPart(0.14, 2.95, 0.28, 0.78, 1.9, 5.69, whiteTrimMat);
    braceR.rotation.z = -0.5;

    // Hayloft window + pulley beam
    addPart(1.6, 1.35, 0.22, 0, 5.75, 5.68, whiteTrimMat);
    addPart(1.25, 1.05, 0.24, 0, 5.75, 5.7, hayMat);
    addPart(0.24, 0.24, 1.2, 0, 7.35, 6.2, whiteTrimMat);

    // Red & White Banded Grain Silo beside Barn
    const siloGeo = new THREE.CylinderGeometry(1.85, 1.85, 7.6, 14);
    const silo = new THREE.Mesh(siloGeo, barnMat);
    silo.position.set(6.8, 3.8, -1.8);
    silo.castShadow = true;
    silo.receiveShadow = true;
    const bandGeo = new THREE.CylinderGeometry(1.9, 1.9, 0.45, 14);
    const band1 = new THREE.Mesh(bandGeo, whiteTrimMat);
    band1.position.set(6.8, 6.8, -1.8);
    const band2 = new THREE.Mesh(bandGeo, whiteTrimMat);
    band2.position.set(6.8, 3.6, -1.8);
    const domeGeo = new THREE.SphereGeometry(1.88, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const dome = new THREE.Mesh(domeGeo, metalMat);
    dome.position.set(6.8, 7.6, -1.8);
    dome.castShadow = true;
    barn.add(silo, band1, band2, dome);
    disposables.push(siloGeo, bandGeo, domeGeo);

    // Golden Hay Bales & Mini Chicken Coop next to barn
    addPart(1.3, 0.8, 0.9, -5.6, 0.4, 3.4, hayMat);
    addPart(1.3, 0.8, 0.9, -5.6, 0.4, 2.3, hayMat);
    addPart(1.3, 0.8, 0.9, -5.6, 1.2, 2.85, hayMat);

    // Cute red & white chicken coop at (-6.8, 0, 5.5) relative to barn
    addPart(2.2, 1.4, 1.8, -6.8, 0.7, 5.5, barnMat);
    addPart(2.5, 0.22, 2.1, -6.8, 1.5, 5.5, whiteTrimMat);
    addPart(0.65, 0.8, 0.12, -6.8, 0.45, 6.42, darkWoodMat);

    scene.add(barn);
    registerBox('barn', bx, bz, 10.0, 12.0);
    registerBox('silo', bx + 6.8, bz - 1.8, 3.9, 3.9);
    registerBox('coop', bx - 6.8, bz + 5.5, 2.4, 2.0);
    interactables.push({
      id: 'barn',
      title: 'Red Timber Barn & Silo',
      subtitle: 'Livestock & Crop Storage',
      description:
        'Freshly painted red timber stalls and grain silo. Cows, milking stations, and crop storage upgrades will operate from here in later stages.',
      soundType: 'wood',
      position: new THREE.Vector3(bx, by, bz + 6.5),
      radius: 5.0,
      actionLabel: 'Inspect Barn',
    });
  }

  // =========================================================================
  // 3. HORSE STABLE (-19, 15) — Matching Red & White Ranch Trim
  // =========================================================================
  {
    const sx = -19;
    const sz = 15;
    const sy = groundHeightAt(sx, sz);
    const stable = new THREE.Group();
    stable.position.set(sx, sy, sz);

    const addPart = (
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
      stable.add(m);
      disposables.push(g);
      return m;
    };

    addPart(8.2, 3.0, 0.35, 0, 1.5, -2.5, barnMat);
    addPart(0.35, 3.0, 5.2, -3.9, 1.5, 0, barnMat);
    addPart(0.35, 3.0, 5.2, 3.9, 1.5, 0, barnMat);
    addPart(0.24, 3.0, 4.8, 0, 1.5, -0.2, whiteTrimMat);
    for (const px of [-3.9, 0, 3.9]) {
      addPart(0.28, 3.2, 0.28, px, 1.6, 2.5, whiteTrimMat);
    }
    const tinRoof = addPart(9.0, 0.22, 6.4, 0, 3.3, 0, houseRoofMat);
    tinRoof.rotation.x = 0.14;

    // Water trough + hay inside stable
    addPart(1.8, 0.55, 0.85, 2.1, 0.28, 2.1, stoneMat);
    addPart(1.6, 0.1, 0.65, 2.1, 0.52, 2.1, new THREE.MeshStandardMaterial({ color: '#33b5e5', roughness: 0.12 }));
    addPart(1.4, 0.7, 0.9, -2.0, 0.35, -1.5, hayMat);

    scene.add(stable);
    registerBox('stable', sx, sz, 8.4, 5.6);
    interactables.push({
      id: 'stable',
      title: 'Horse Stable',
      subtitle: 'Stalls & Water Trough',
      description:
        'Shaded red-and-white stalls with fresh water and golden hay. Ready for grooming, saddling, and training Chestnut in Stage 3.',
      soundType: 'wood',
      position: new THREE.Vector3(sx, sy, sz + 3.4),
      radius: 4.5,
      actionLabel: 'Inspect Stable',
    });
  }

  // =========================================================================
  // 5. WHITE WOODEN RANCH FENCES SURROUNDING ANIMAL FARMS
  // =========================================================================
  {
    const postGeo = new THREE.BoxGeometry(0.2, 1.24, 0.2);
    const capGeo = new THREE.ConeGeometry(0.16, 0.16, 4);
    capGeo.rotateY(Math.PI / 4);
    const railGeo = new THREE.BoxGeometry(3.0, 0.13, 0.09);
    disposables.push(postGeo, capGeo, railGeo);

    const addWhiteFenceRun = (x1: number, z1: number, x2: number, z2: number) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const count = Math.max(1, Math.round(len / 3));
      const angle = Math.atan2(dx, dz);

      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const mx = x1 + dx * t;
        const mz = z1 + dz * t;
        const my = groundHeightAt(mx, mz);

        const seg = new THREE.Group();
        seg.position.set(mx, my, mz);
        seg.rotation.y = angle - Math.PI / 2;

        const post = new THREE.Mesh(postGeo, whiteFenceMat);
        post.position.set(0, 0.62, 0);
        post.castShadow = true;
        post.receiveShadow = true;

        const cap = new THREE.Mesh(capGeo, whiteFenceMat);
        cap.position.set(0, 1.32, 0);
        cap.castShadow = true;

        seg.add(post, cap);

        if (i < count) {
          const spanLen = len / count;
          const topRail = new THREE.Mesh(railGeo, whiteFenceMat);
          topRail.scale.x = spanLen / 3.0;
          topRail.position.set(spanLen * 0.5, 0.96, 0);
          topRail.castShadow = true;

          const botRail = new THREE.Mesh(railGeo, whiteFenceMat);
          botRail.scale.x = spanLen / 3.0;
          botRail.position.set(spanLen * 0.5, 0.5, 0);
          botRail.castShadow = true;

          seg.add(topRail, botRail);
        }

        scene.add(seg);
      }

      const minX = Math.min(x1, x2) - 0.25;
      const maxX = Math.max(x1, x2) + 0.25;
      const minZ = Math.min(z1, z2) - 0.25;
      const maxZ = Math.max(z1, z2) + 0.25;
      colliders.push({ id: `wfence_${x1}_${z1}`, minX, maxX, minZ, maxZ });
    };

    // Horse Corral White Fence (gate open on east side facing dirt road)
    addWhiteFenceRun(-25, 24, -10, 24);
    addWhiteFenceRun(-25, 9, -25, 24);
    addWhiteFenceRun(-10, 9, -10, 15);
    addWhiteFenceRun(-10, 20, -10, 24);

    // Dairy Cow Pasture White Fence (gate open on west side facing central yard)
    addWhiteFenceRun(10, -8, 29, -8);
    addWhiteFenceRun(29, -8, 29, 4);
    addWhiteFenceRun(10, 4, 29, 4);
    addWhiteFenceRun(10, -8, 10, -4.5);
    addWhiteFenceRun(10, 0.5, 10, 4);

    // Decorative White Fence beside Farmhouse Front Yard
    addWhiteFenceRun(-21, -4, -17.5, -4);
    addWhiteFenceRun(-12.5, -4, -9, -4);
  }

  // =========================================================================
  // 6. STARTER HORSE ("Chestnut") + COWS + CHICKENS + RANCH DOG
  // =========================================================================
  {
    const hx = -15.5;
    const hz = 19.5;
    const hy = groundHeightAt(hx, hz);
    horseRig = buildHorseRig(disposables);
    horseRig.root.position.set(hx, hy, hz);
    horseRig.visual.rotation.y = 0.7;
    scene.add(horseRig.root);
    interactables.push({
      id: 'horse_chestnut',
      title: 'Chestnut (Starter Horse)',
      subtitle: 'Mounted Companion · Ready to Ride',
      description:
        'Mount Chestnut with E to ride across the countryside, gallop with Shift, jump fences with Space, or whistle with F so Chestnut follows you!',
      soundType: 'horse',
      position: horseRig.root.position,
      radius: 3.6,
      actionLabel: 'Mount Chestnut',
      dynamic: true,
    });

    interactables.push({
      id: 'pond',
      title: 'Springwater Pond',
      subtitle: 'Fresh Water Source',
      description: 'Crystal-clear spring water for horses, livestock troughs, and crop irrigation.',
      soundType: 'wood',
      position: new THREE.Vector3(20, groundHeightAt(20, 13), 13),
      radius: 4.2,
      actionLabel: 'Check Water Source',
    });
  }

  return { colliders, interactables, horseRig };
}

function buildHorseRig(disposables: Array<{ dispose: () => void }>): HorseRig {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  const bodyGroup = new THREE.Group();
  visual.add(bodyGroup);
  root.add(visual);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.7, 2.3);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);
  disposables.push(shadowTex, shadowGeo, shadowMat);

  const coatMat = new THREE.MeshStandardMaterial({ color: '#9e5026', roughness: 0.76 });
  const maneMat = new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.9 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: '#63371a', roughness: 0.52 });
  const bridleMat = new THREE.MeshStandardMaterial({ color: '#422212', roughness: 0.5 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: '#242120', roughness: 0.45 });
  disposables.push(coatMat, maneMat, saddleMat, bridleMat, hoofMat);

  const bodyGeo = new THREE.BoxGeometry(0.68, 0.72, 1.58);
  const body = new THREE.Mesh(bodyGeo, coatMat);
  body.position.set(0, 1.14, 0);
  body.castShadow = true;

  const saddleGeo = new THREE.BoxGeometry(0.74, 0.14, 0.68);
  const saddle = new THREE.Mesh(saddleGeo, saddleMat);
  saddle.position.set(0, 1.52, -0.05);
  saddle.castShadow = true;

  const pommelGeo = new THREE.BoxGeometry(0.46, 0.12, 0.14);
  const pommel = new THREE.Mesh(pommelGeo, saddleMat);
  pommel.position.set(0, 1.62, 0.22);

  // Anchor where mounted player sits
  const saddleSeat = new THREE.Object3D();
  saddleSeat.position.set(0, 1.54, -0.06);
  bodyGroup.add(body, saddle, pommel, saddleSeat);

  // Articulated 4 legs with hip/shoulder pivots at y = 0.92
  const legGeo = new THREE.BoxGeometry(0.16, 0.82, 0.16);
  const hoofGeo = new THREE.BoxGeometry(0.18, 0.12, 0.19);

  const makeHorseLeg = (lx: number, lz: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.92, lz);
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(0, -0.41, 0);
    leg.castShadow = true;
    const hoof = new THREE.Mesh(hoofGeo, hoofMat);
    hoof.position.set(0, -0.84, 0.01);
    pivot.add(leg, hoof);
    bodyGroup.add(pivot);
    return pivot;
  };

  const flLegPivot = makeHorseLeg(-0.22, 0.56);
  const frLegPivot = makeHorseLeg(0.22, 0.56);
  const blLegPivot = makeHorseLeg(-0.22, -0.56);
  const brLegPivot = makeHorseLeg(0.22, -0.56);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.34, 0.62);
  const neckGeo = new THREE.BoxGeometry(0.32, 0.75, 0.36);
  const neck = new THREE.Mesh(neckGeo, coatMat);
  neck.position.set(0, 0.32, 0.16);
  neck.rotation.x = 0.45;
  neck.castShadow = true;

  const maneGeo = new THREE.BoxGeometry(0.12, 0.68, 0.16);
  const mane = new THREE.Mesh(maneGeo, maneMat);
  mane.position.set(0, 0.38, -0.01);
  mane.rotation.x = 0.45;

  const headGeo = new THREE.BoxGeometry(0.3, 0.32, 0.58);
  const head = new THREE.Mesh(headGeo, coatMat);
  head.position.set(0, 0.6, 0.42);
  head.rotation.x = 0.35;
  head.castShadow = true;

  const bridleGeo = new THREE.BoxGeometry(0.32, 0.1, 0.12);
  const bridle = new THREE.Mesh(bridleGeo, bridleMat);
  bridle.position.set(0, 0.53, 0.58);
  bridle.rotation.x = 0.35;

  const earGeo = new THREE.ConeGeometry(0.06, 0.16, 5);
  const earL = new THREE.Mesh(earGeo, coatMat);
  earL.position.set(-0.09, 0.82, 0.28);
  const earR = new THREE.Mesh(earGeo, coatMat);
  earR.position.set(0.09, 0.82, 0.28);

  headPivot.add(neck, mane, head, bridle, earL, earR);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.36, -0.8);
  const tailGeo = new THREE.BoxGeometry(0.14, 0.72, 0.14);
  const tail = new THREE.Mesh(tailGeo, maneMat);
  tail.position.set(0, -0.32, -0.06);
  tail.rotation.x = 0.25;
  tailPivot.add(tail);

  bodyGroup.add(headPivot, tailPivot);
  disposables.push(
    bodyGeo,
    saddleGeo,
    pommelGeo,
    legGeo,
    hoofGeo,
    neckGeo,
    maneGeo,
    headGeo,
    bridleGeo,
    earGeo,
    tailGeo
  );

  return {
    root,
    visual,
    bodyGroup,
    headPivot,
    tailPivot,
    flLegPivot,
    frLegPivot,
    blLegPivot,
    brLegPivot,
    saddleSeat,
    shadowPlane,
  };
}
