import * as THREE from 'three';
import {
  createContactShadowTexture,
  createDenimTexture,
  createFloralFabricTexture,
  createHorseCoatTexture,
  createLeatherTexture,
  createPlaidShirtTexture,
  createSkinTexture,
} from './textures';

export interface PlayerRig {
  root: THREE.Group;
  visual: THREE.Group;
  headGroup: THREE.Group;
  torsoGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftShinPivot: THREE.Group;
  rightShinPivot: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  shadowPlane: THREE.Mesh;
}

export interface WifeRig {
  root: THREE.Group;
  visual: THREE.Group;
  headGroup: THREE.Group;
  torsoGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftShinPivot: THREE.Group;
  rightShinPivot: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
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
  flLowerPivot: THREE.Group;
  frLowerPivot: THREE.Group;
  blLowerPivot: THREE.Group;
  brLowerPivot: THREE.Group;
  saddleSeat: THREE.Object3D;
  shadowPlane: THREE.Mesh;
}

export function buildRealisticPlayerCharacter(
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): PlayerRig {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.44,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  const skinTex = createSkinTexture('#e6b38f', '#d88c72');
  const shirtTex = createPlaidShirtTexture('#b83b2b', '#4d1f18', maxAnisotropy);
  const denimTex = createDenimTexture('#2c4f78', '#1a324d', maxAnisotropy);
  const leatherTex = createLeatherTexture('#5a351c', '#331c0d', maxAnisotropy);

  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.56 });
  const shirtMat = new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.84 });
  const vestMat = new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.58 });
  const denimMat = new THREE.MeshStandardMaterial({ map: denimTex, roughness: 0.82 });
  const bootMat = new THREE.MeshStandardMaterial({ map: leatherTex, color: '#452815', roughness: 0.42 });
  const hatMat = new THREE.MeshStandardMaterial({ color: '#7d502d', roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#332014', roughness: 0.88 });
  const stubbleMat = new THREE.MeshStandardMaterial({ color: '#4a3123', roughness: 0.9 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#f9f6f0', roughness: 0.2 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#4d6b45', roughness: 0.15 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.1 });
  const lipMat = new THREE.MeshStandardMaterial({ color: '#b56e5c', roughness: 0.48 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e5b842', roughness: 0.24, metalness: 0.86 });

  disposables.push(
    shadowTex,
    shadowGeo,
    shadowMat,
    skinTex,
    shirtTex,
    denimTex,
    leatherTex,
    skinMat,
    shirtMat,
    vestMat,
    denimMat,
    bootMat,
    hatMat,
    hairMat,
    stubbleMat,
    scleraMat,
    irisMat,
    pupilMat,
    lipMat,
    brassMat
  );

  // Pelvis / Hips
  const pelvisGeo = new THREE.CylinderGeometry(0.155, 0.145, 0.16, 14);
  pelvisGeo.scale(1.18, 1, 0.78);
  const pelvis = new THREE.Mesh(pelvisGeo, denimMat);
  pelvis.position.set(0, 0.91, 0);
  pelvis.castShadow = true;
  visual.add(pelvis);
  disposables.push(pelvisGeo);

  // Sculpted 2-Segment Legs + Cowboy Boots
  const thighGeo = new THREE.CylinderGeometry(0.086, 0.068, 0.42, 12);
  const kneeGeo = new THREE.SphereGeometry(0.066, 10, 10);
  const shinGeo = new THREE.CylinderGeometry(0.065, 0.049, 0.34, 12);
  const bootShaftGeo = new THREE.CylinderGeometry(0.056, 0.052, 0.18, 12);
  const bootFootGeo = new THREE.CapsuleGeometry(0.052, 0.12, 6, 10);
  bootFootGeo.rotateX(Math.PI / 2);
  const heelGeo = new THREE.BoxGeometry(0.085, 0.036, 0.07);
  disposables.push(thighGeo, kneeGeo, shinGeo, bootShaftGeo, bootFootGeo, heelGeo);

  const makeLeg = (xOffset: number): { hip: THREE.Group; shin: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.88, 0);

    const thigh = new THREE.Mesh(thighGeo, denimMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    const knee = new THREE.Mesh(kneeGeo, denimMat);
    knee.position.y = -0.41;

    const shin = new THREE.Group();
    shin.position.set(0, -0.41, 0);

    const calf = new THREE.Mesh(shinGeo, denimMat);
    calf.position.y = -0.17;
    calf.castShadow = true;

    const shaft = new THREE.Mesh(bootShaftGeo, bootMat);
    shaft.position.y = -0.35;
    shaft.castShadow = true;

    const foot = new THREE.Mesh(bootFootGeo, bootMat);
    foot.scale.set(1.0, 0.78, 1.15);
    foot.position.set(0, -0.43, 0.055);
    foot.castShadow = true;

    const heel = new THREE.Mesh(heelGeo, hairMat);
    heel.position.set(0, -0.452, -0.025);

    shin.add(calf, shaft, foot, heel);
    hip.add(thigh, knee, shin);
    visual.add(hip);
    return { hip, shin };
  };

  const leftLeg = makeLeg(-0.105);
  const rightLeg = makeLeg(0.105);

  // Sculpted Male Torso (Lathe profile for chest/waist taper)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.96, 0);
  visual.add(torsoGroup);

  const torsoPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.145, 0.02),
    new THREE.Vector2(0.14, 0.16),
    new THREE.Vector2(0.175, 0.34),
    new THREE.Vector2(0.19, 0.48),
    new THREE.Vector2(0.14, 0.54),
    new THREE.Vector2(0.055, 0.56),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 16);
  torsoGeo.scale(1.22, 1.0, 0.74);
  const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;

  // Leather Vest panels & Belt
  const vestGeo = new THREE.CylinderGeometry(0.195, 0.155, 0.44, 14, 1, true, Math.PI * 0.16, Math.PI * 1.68);
  vestGeo.scale(1.24, 1.0, 0.77);
  const vest = new THREE.Mesh(vestGeo, vestMat);
  vest.position.set(0, 0.3, -0.005);
  vest.castShadow = true;

  const beltGeo = new THREE.CylinderGeometry(0.154, 0.154, 0.055, 16);
  beltGeo.scale(1.2, 1.0, 0.8);
  const belt = new THREE.Mesh(beltGeo, hairMat);
  belt.position.y = 0.01;

  const buckleGeo = new THREE.BoxGeometry(0.08, 0.06, 0.03);
  const buckle = new THREE.Mesh(buckleGeo, brassMat);
  buckle.position.set(0, 0.01, 0.125);

  const collarGeo = new THREE.TorusGeometry(0.082, 0.022, 8, 14);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, shirtMat);
  collar.position.set(0, 0.54, 0.01);

  torsoGroup.add(torsoMesh, vest, belt, buckle, collar);
  disposables.push(torsoGeo, vestGeo, beltGeo, buckleGeo, collarGeo);

  // Articulated 2-Segment Arms (Rolled Flannel Sleeves + Forearms + Sculpted Hands)
  const shoulderGeo = new THREE.SphereGeometry(0.068, 10, 10);
  const upperArmGeo = new THREE.CylinderGeometry(0.056, 0.048, 0.25, 10);
  const elbowGeo = new THREE.SphereGeometry(0.046, 8, 8);
  const forearmGeo = new THREE.CylinderGeometry(0.046, 0.036, 0.24, 10);
  const palmGeo = new THREE.SphereGeometry(0.042, 10, 8);
  palmGeo.scale(0.75, 1.25, 0.95);
  const thumbGeo = new THREE.CapsuleGeometry(0.012, 0.028, 4, 6);
  disposables.push(shoulderGeo, upperArmGeo, elbowGeo, forearmGeo, palmGeo, thumbGeo);

  const makeArm = (xOffset: number): { shoulder: THREE.Group; forearm: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 0.48, 0);

    const cap = new THREE.Mesh(shoulderGeo, shirtMat);
    cap.castShadow = true;

    const upper = new THREE.Mesh(upperArmGeo, shirtMat);
    upper.position.y = -0.125;
    upper.castShadow = true;

    const elbow = new THREE.Mesh(elbowGeo, skinMat);
    elbow.position.y = -0.25;

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.25, 0);

    const lower = new THREE.Mesh(forearmGeo, skinMat);
    lower.position.y = -0.12;
    lower.castShadow = true;

    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.position.set(0, -0.27, 0.01);
    palm.castShadow = true;

    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.position.set(xOffset > 0 ? -0.032 : 0.032, -0.26, 0.032);
    thumb.rotation.x = 0.4;

    forearm.add(lower, palm, thumb);
    shoulder.add(cap, upper, elbow, forearm);
    torsoGroup.add(shoulder);
    return { shoulder, forearm };
  };

  const leftArm = makeArm(-0.235);
  const rightArm = makeArm(0.235);

  // Realistic Male Head, Facial Features, Blinking Eyelids & Rancher Hat
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.56, 0.01);
  torsoGroup.add(headGroup);

  const neckGeo = new THREE.CylinderGeometry(0.056, 0.066, 0.11, 12);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 0.04;

  const craniumGeo = new THREE.SphereGeometry(0.118, 18, 16);
  craniumGeo.scale(0.88, 1.08, 0.95);
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.position.y = 0.19;
  cranium.castShadow = true;

  const jawGeo = new THREE.CylinderGeometry(0.088, 0.064, 0.08, 12);
  jawGeo.scale(0.95, 1.0, 0.92);
  const jaw = new THREE.Mesh(jawGeo, stubbleMat);
  jaw.position.set(0, 0.125, 0.018);

  const noseGeo = new THREE.ConeGeometry(0.02, 0.052, 6);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, 0.185, 0.112);
  nose.rotation.x = 0.32;

  const earGeo = new THREE.SphereGeometry(0.024, 8, 8);
  earGeo.scale(0.5, 1.2, 0.8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.105, 0.19, 0);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.105, 0.19, 0);

  // Eyes + Eyelids
  const eyeGeo = new THREE.SphereGeometry(0.017, 10, 8);
  const irisGeo = new THREE.SphereGeometry(0.011, 8, 8);
  const pupilGeo = new THREE.SphereGeometry(0.006, 8, 8);
  const browGeo = new THREE.BoxGeometry(0.036, 0.01, 0.012);
  const lidGeo = new THREE.SphereGeometry(0.019, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);

  const makeEye = (ex: number) => {
    const sclera = new THREE.Mesh(eyeGeo, scleraMat);
    sclera.position.set(ex, 0.205, 0.095);
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(ex, 0.205, 0.106);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(ex, 0.205, 0.112);
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(ex, 0.23, 0.102);
    brow.rotation.z = ex < 0 ? 0.08 : -0.08;
    const lid = new THREE.Mesh(lidGeo, skinMat);
    lid.position.set(ex, 0.207, 0.096);
    lid.rotation.x = -0.35;
    headGroup.add(sclera, iris, pupil, brow, lid);
    return lid;
  };
  const leftEyelid = makeEye(-0.04);
  const rightEyelid = makeEye(0.04);

  const mouthGeo = new THREE.CapsuleGeometry(0.007, 0.034, 4, 6);
  mouthGeo.rotateZ(Math.PI / 2);
  const mouth = new THREE.Mesh(mouthGeo, lipMat);
  mouth.position.set(0, 0.145, 0.102);

  // Short hair + Rancher Hat
  const hairCapGeo = new THREE.SphereGeometry(0.121, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hairCapGeo.scale(0.9, 1.05, 0.98);
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.position.set(0, 0.2, -0.012);

  const brimPts = [
    new THREE.Vector2(0.105, 0.01),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.245, 0.015),
    new THREE.Vector2(0.245, 0.028),
    new THREE.Vector2(0.105, 0.022),
  ];
  const brimGeo = new THREE.LatheGeometry(brimPts, 20);
  brimGeo.scale(0.92, 1.0, 1.08);
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.position.set(0, 0.268, 0);
  brim.castShadow = true;

  const crownGeo = new THREE.CylinderGeometry(0.092, 0.112, 0.115, 16);
  crownGeo.scale(0.9, 1.0, 1.05);
  const crown = new THREE.Mesh(crownGeo, hatMat);
  crown.position.set(0, 0.33, 0);
  crown.castShadow = true;

  const hatBandGeo = new THREE.CylinderGeometry(0.114, 0.114, 0.024, 16);
  hatBandGeo.scale(0.9, 1.0, 1.05);
  const hatBand = new THREE.Mesh(hatBandGeo, hairMat);
  hatBand.position.set(0, 0.285, 0);

  headGroup.add(neck, cranium, jaw, nose, earL, earR, mouth, hairCap, brim, crown, hatBand);
  disposables.push(
    neckGeo,
    craniumGeo,
    jawGeo,
    noseGeo,
    earGeo,
    eyeGeo,
    irisGeo,
    pupilGeo,
    browGeo,
    lidGeo,
    mouthGeo,
    hairCapGeo,
    brimGeo,
    crownGeo,
    hatBandGeo
  );

  return {
    root,
    visual,
    headGroup,
    torsoGroup,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftForearmPivot: leftArm.forearm,
    rightForearmPivot: rightArm.forearm,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftShinPivot: leftLeg.shin,
    rightShinPivot: rightLeg.shin,
    leftEyelid,
    rightEyelid,
    shadowPlane,
  };
}

export function buildRealisticWifeCharacter(
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): WifeRig {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.05, 1.05);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.42,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  const skinTex = createSkinTexture('#efc2a4', '#e38a7c');
  const dressTex = createFloralFabricTexture('#527a66', '#f7dfd4', maxAnisotropy);
  const cardiganTex = createPlaidShirtTexture('#c96c4d', '#94432a', maxAnisotropy);
  const leatherTex = createLeatherTexture('#663e24', '#382012', maxAnisotropy);

  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.54 });
  const dressMat = new THREE.MeshStandardMaterial({ map: dressTex, roughness: 0.82, side: THREE.DoubleSide });
  const cardiganMat = new THREE.MeshStandardMaterial({ map: cardiganTex, roughness: 0.88 });
  const bootMat = new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.44 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#5c311d', roughness: 0.72 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#fbf8f4', roughness: 0.18 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#3b6b5c', roughness: 0.14 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.1 });
  const lipMat = new THREE.MeshStandardMaterial({ color: '#c45b5e', roughness: 0.42 });

  disposables.push(
    shadowTex,
    shadowGeo,
    shadowMat,
    skinTex,
    dressTex,
    cardiganTex,
    leatherTex,
    skinMat,
    dressMat,
    cardiganMat,
    bootMat,
    hairMat,
    scleraMat,
    irisMat,
    pupilMat,
    lipMat
  );

  // Slender Articulated Legs + Ankle Boots (under flowing midi skirt)
  const thighGeo = new THREE.CylinderGeometry(0.068, 0.055, 0.4, 12);
  const shinGeo = new THREE.CylinderGeometry(0.052, 0.038, 0.34, 12);
  const bootFootGeo = new THREE.CapsuleGeometry(0.044, 0.1, 6, 10);
  bootFootGeo.rotateX(Math.PI / 2);
  disposables.push(thighGeo, shinGeo, bootFootGeo);

  const makeLeg = (xOffset: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.84, 0);
    const thigh = new THREE.Mesh(thighGeo, skinMat);
    thigh.position.y = -0.2;
    const shin = new THREE.Group();
    shin.position.set(0, -0.39, 0);
    const calf = new THREE.Mesh(shinGeo, skinMat);
    calf.position.y = -0.17;
    calf.castShadow = true;
    const boot = new THREE.Mesh(bootFootGeo, bootMat);
    boot.scale.set(0.95, 0.78, 1.1);
    boot.position.set(0, -0.38, 0.045);
    boot.castShadow = true;
    shin.add(calf, boot);
    hip.add(thigh, shin);
    visual.add(hip);
    return { hip, shin };
  };
  const leftLeg = makeLeg(-0.088);
  const rightLeg = makeLeg(0.088);

  // Torso + Flowing Sundress Skirt + Knit Cardigan
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.88, 0);
  visual.add(torsoGroup);

  const skirtPts = [
    new THREE.Vector2(0.24, -0.44),
    new THREE.Vector2(0.21, -0.24),
    new THREE.Vector2(0.16, -0.06),
    new THREE.Vector2(0.125, 0.04),
    new THREE.Vector2(0.135, 0.18),
    new THREE.Vector2(0.155, 0.34),
    new THREE.Vector2(0.145, 0.46),
    new THREE.Vector2(0.055, 0.5),
  ];
  const dressGeo = new THREE.LatheGeometry(skirtPts, 18);
  dressGeo.scale(1.12, 1.0, 0.78);
  const dressMesh = new THREE.Mesh(dressGeo, dressMat);
  dressMesh.castShadow = true;
  dressMesh.receiveShadow = true;

  const cardiganGeo = new THREE.CylinderGeometry(0.16, 0.132, 0.38, 14, 1, true, Math.PI * 0.18, Math.PI * 1.64);
  cardiganGeo.scale(1.14, 1.0, 0.81);
  const cardigan = new THREE.Mesh(cardiganGeo, cardiganMat);
  cardigan.position.set(0, 0.28, -0.005);
  cardigan.castShadow = true;

  torsoGroup.add(dressMesh, cardigan);
  disposables.push(dressGeo, cardiganGeo);

  // Articulated Feminine Arms
  const shoulderGeo = new THREE.SphereGeometry(0.052, 10, 10);
  const upperArmGeo = new THREE.CylinderGeometry(0.042, 0.036, 0.24, 10);
  const forearmGeo = new THREE.CylinderGeometry(0.035, 0.028, 0.23, 10);
  const handGeo = new THREE.SphereGeometry(0.034, 8, 8);
  handGeo.scale(0.72, 1.22, 0.9);
  disposables.push(shoulderGeo, upperArmGeo, forearmGeo, handGeo);

  const makeArm = (xOffset: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 0.44, 0);
    const cap = new THREE.Mesh(shoulderGeo, cardiganMat);
    const upper = new THREE.Mesh(upperArmGeo, cardiganMat);
    upper.position.y = -0.12;
    upper.castShadow = true;

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.24, 0);
    const lower = new THREE.Mesh(forearmGeo, skinMat);
    lower.position.y = -0.115;
    lower.castShadow = true;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.25, 0.008);
    forearm.add(lower, hand);
    shoulder.add(cap, upper, forearm);
    torsoGroup.add(shoulder);
    return { shoulder, forearm };
  };

  const leftArm = makeArm(-0.195);
  const rightArm = makeArm(0.195);

  // Sculpted Female Head, Expressive Face & Wavy Auburn Hair
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.5, 0.01);
  torsoGroup.add(headGroup);

  const neckGeo = new THREE.CylinderGeometry(0.044, 0.054, 0.1, 12);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 0.04;

  const faceGeo = new THREE.SphereGeometry(0.108, 18, 16);
  faceGeo.scale(0.86, 1.06, 0.92);
  const face = new THREE.Mesh(faceGeo, skinMat);
  face.position.y = 0.18;
  face.castShadow = true;

  const noseGeo = new THREE.ConeGeometry(0.015, 0.04, 6);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, 0.175, 0.098);
  nose.rotation.x = 0.32;

  const eyeGeo = new THREE.SphereGeometry(0.016, 10, 8);
  const irisGeo = new THREE.SphereGeometry(0.0105, 8, 8);
  const pupilGeo = new THREE.SphereGeometry(0.0055, 8, 8);
  const lashGeo = new THREE.BoxGeometry(0.032, 0.007, 0.01);
  const lidGeo = new THREE.SphereGeometry(0.018, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);

  const makeEye = (ex: number) => {
    const sclera = new THREE.Mesh(eyeGeo, scleraMat);
    sclera.position.set(ex, 0.192, 0.084);
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(ex, 0.192, 0.094);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(ex, 0.192, 0.1);
    const brow = new THREE.Mesh(lashGeo, hairMat);
    brow.position.set(ex, 0.215, 0.091);
    const lid = new THREE.Mesh(lidGeo, skinMat);
    lid.position.set(ex, 0.194, 0.085);
    lid.rotation.x = -0.35;
    headGroup.add(sclera, iris, pupil, brow, lid);
    return lid;
  };
  const leftEyelid = makeEye(-0.036);
  const rightEyelid = makeEye(0.036);

  const lipGeo = new THREE.CapsuleGeometry(0.007, 0.028, 4, 6);
  lipGeo.rotateZ(Math.PI / 2);
  const lips = new THREE.Mesh(lipGeo, lipMat);
  lips.position.set(0, 0.138, 0.091);

  // Layered wavy hair crown + side waves + flowing back hair
  const hairCrownGeo = new THREE.SphereGeometry(0.115, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.65);
  hairCrownGeo.scale(0.92, 1.04, 1.0);
  const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCrown.position.set(0, 0.19, -0.014);
  hairCrown.castShadow = true;

  const sideHairGeo = new THREE.CapsuleGeometry(0.034, 0.18, 6, 8);
  const hairL = new THREE.Mesh(sideHairGeo, hairMat);
  hairL.position.set(-0.086, 0.11, -0.015);
  hairL.rotation.z = -0.1;
  const hairR = new THREE.Mesh(sideHairGeo, hairMat);
  hairR.position.set(0.086, 0.11, -0.015);
  hairR.rotation.z = 0.1;

  const backHairGeo = new THREE.CapsuleGeometry(0.068, 0.24, 6, 10);
  backHairGeo.scale(1.15, 1.0, 0.62);
  const backHair = new THREE.Mesh(backHairGeo, hairMat);
  backHair.position.set(0, 0.08, -0.075);
  backHair.rotation.x = 0.12;
  backHair.castShadow = true;

  headGroup.add(neck, face, nose, lips, hairCrown, hairL, hairR, backHair);
  disposables.push(
    neckGeo,
    faceGeo,
    noseGeo,
    eyeGeo,
    irisGeo,
    pupilGeo,
    lashGeo,
    lidGeo,
    lipGeo,
    hairCrownGeo,
    sideHairGeo,
    backHairGeo
  );

  return {
    root,
    visual,
    headGroup,
    torsoGroup,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftForearmPivot: leftArm.forearm,
    rightForearmPivot: rightArm.forearm,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftShinPivot: leftLeg.shin,
    rightShinPivot: rightLeg.shin,
    leftEyelid,
    rightEyelid,
    shadowPlane,
  };
}

export function buildRealisticHorseRig(
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): HorseRig {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  const bodyGroup = new THREE.Group();
  visual.add(bodyGroup);
  root.add(visual);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.9, 2.5);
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

  const coatTex = createHorseCoatTexture('#944822', '#6b2f12', maxAnisotropy);
  const leatherTex = createLeatherTexture('#5a3017', '#2f1609', maxAnisotropy);

  const coatMat = new THREE.MeshStandardMaterial({ map: coatTex, roughness: 0.62 });
  const darkCoatMat = new THREE.MeshStandardMaterial({ color: '#6b3215', roughness: 0.66 });
  const whiteBlazeMat = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.78 });
  const maneMat = new THREE.MeshStandardMaterial({ color: '#24160e', roughness: 0.88 });
  const saddleMat = new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.46 });
  const bridleMat = new THREE.MeshStandardMaterial({ color: '#381e10', roughness: 0.42 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: '#242120', roughness: 0.36 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#17110d', roughness: 0.12 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#c4ccd4', roughness: 0.22, metalness: 0.88 });

  disposables.push(
    shadowTex,
    shadowGeo,
    shadowMat,
    coatTex,
    leatherTex,
    coatMat,
    darkCoatMat,
    whiteBlazeMat,
    maneMat,
    saddleMat,
    bridleMat,
    hoofMat,
    eyeMat,
    metalMat
  );

  // Sculpted Equine Barrel Torso via LatheGeometry oriented along Z
  const barrelPts = [
    new THREE.Vector2(0.01, -0.84),
    new THREE.Vector2(0.24, -0.78),
    new THREE.Vector2(0.37, -0.52),
    new THREE.Vector2(0.39, -0.15),
    new THREE.Vector2(0.38, 0.25),
    new THREE.Vector2(0.36, 0.62),
    new THREE.Vector2(0.26, 0.82),
    new THREE.Vector2(0.01, 0.88),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 20);
  barrelGeo.rotateX(Math.PI / 2);
  barrelGeo.scale(0.84, 1.02, 1.0);
  const barrel = new THREE.Mesh(barrelGeo, coatMat);
  barrel.position.set(0, 1.15, 0);
  barrel.castShadow = true;
  barrel.receiveShadow = true;

  // Muscular Chest & Hindquarters Sculpted Caps
  const chestGeo = new THREE.SphereGeometry(0.33, 14, 12);
  chestGeo.scale(0.88, 1.05, 0.92);
  const chest = new THREE.Mesh(chestGeo, coatMat);
  chest.position.set(0, 1.16, 0.56);
  chest.castShadow = true;

  const rumpGeo = new THREE.SphereGeometry(0.35, 14, 12);
  rumpGeo.scale(0.9, 1.04, 0.98);
  const rump = new THREE.Mesh(rumpGeo, coatMat);
  rump.position.set(0, 1.2, -0.56);
  rump.castShadow = true;

  // Detailed Western Ranch Saddle, Blanket, Girth & Stirrups
  const blanketGeo = new THREE.CylinderGeometry(0.41, 0.41, 0.66, 16, 1, true, -Math.PI * 0.45, Math.PI * 0.9);
  blanketGeo.rotateZ(Math.PI / 2);
  blanketGeo.rotateY(Math.PI / 2);
  blanketGeo.scale(0.86, 1.02, 1.0);
  const blanket = new THREE.Mesh(blanketGeo, whiteBlazeMat);
  blanket.position.set(0, 1.21, 0.02);

  const saddleBaseGeo = new THREE.CapsuleGeometry(0.24, 0.34, 6, 12);
  saddleBaseGeo.rotateX(Math.PI / 2);
  saddleBaseGeo.scale(1.18, 0.38, 1.0);
  const saddleBase = new THREE.Mesh(saddleBaseGeo, saddleMat);
  saddleBase.position.set(0, 1.5, 0.02);
  saddleBase.castShadow = true;

  const cantleGeo = new THREE.TorusGeometry(0.18, 0.042, 8, 14, Math.PI);
  const cantle = new THREE.Mesh(cantleGeo, saddleMat);
  cantle.position.set(0, 1.54, -0.22);
  cantle.rotation.x = -0.35;

  const hornStemGeo = new THREE.CylinderGeometry(0.024, 0.036, 0.12, 8);
  const hornStem = new THREE.Mesh(hornStemGeo, saddleMat);
  hornStem.position.set(0, 1.6, 0.24);
  const hornCapGeo = new THREE.CylinderGeometry(0.045, 0.025, 0.035, 8);
  const hornCap = new THREE.Mesh(hornCapGeo, saddleMat);
  hornCap.position.set(0, 1.67, 0.24);

  const stirrupStrapGeo = new THREE.BoxGeometry(0.035, 0.46, 0.05);
  const stirrupRingGeo = new THREE.TorusGeometry(0.055, 0.012, 6, 10);
  for (const sx of [-0.34, 0.34]) {
    const strap = new THREE.Mesh(stirrupStrapGeo, saddleMat);
    strap.position.set(sx, 1.24, 0.06);
    const iron = new THREE.Mesh(stirrupRingGeo, metalMat);
    iron.position.set(sx, 0.98, 0.06);
    iron.rotation.y = Math.PI / 2;
    bodyGroup.add(strap, iron);
  }

  const saddleSeat = new THREE.Object3D();
  saddleSeat.position.set(0, 1.52, 0.01);

  bodyGroup.add(barrel, chest, rump, blanket, saddleBase, cantle, hornStem, hornCap, saddleSeat);
  disposables.push(
    barrelGeo,
    chestGeo,
    rumpGeo,
    blanketGeo,
    saddleBaseGeo,
    cantleGeo,
    hornStemGeo,
    hornCapGeo,
    stirrupStrapGeo,
    stirrupRingGeo
  );

  // Two-Segment Articulated Equine Legs (Shoulder/Hip + Knee/Hock + White Stockings + Hooves)
  const upperForeGeo = new THREE.CylinderGeometry(0.115, 0.068, 0.48, 10);
  const upperHindGeo = new THREE.CylinderGeometry(0.145, 0.075, 0.5, 10);
  const jointGeo = new THREE.SphereGeometry(0.062, 8, 8);
  const cannonGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.32, 10);
  const sockGeo = new THREE.CylinderGeometry(0.046, 0.048, 0.14, 10);
  const hoofGeo = new THREE.CylinderGeometry(0.052, 0.066, 0.085, 10);
  disposables.push(upperForeGeo, upperHindGeo, jointGeo, cannonGeo, sockGeo, hoofGeo);

  const makeHorseLeg = (
    lx: number,
    lz: number,
    isHind: boolean,
    hasSock: boolean
  ): { upper: THREE.Group; lower: THREE.Group } => {
    const upper = new THREE.Group();
    upper.position.set(lx, 0.98, lz);

    const upperMesh = new THREE.Mesh(isHind ? upperHindGeo : upperForeGeo, coatMat);
    upperMesh.position.y = -0.24;
    upperMesh.castShadow = true;

    const joint = new THREE.Mesh(jointGeo, coatMat);
    joint.position.y = -0.49;

    const lower = new THREE.Group();
    lower.position.set(0, -0.49, 0);

    const cannon = new THREE.Mesh(cannonGeo, coatMat);
    cannon.position.y = -0.16;
    cannon.castShadow = true;

    const sock = new THREE.Mesh(sockGeo, hasSock ? whiteBlazeMat : darkCoatMat);
    sock.position.y = -0.36;

    const hoof = new THREE.Mesh(hoofGeo, hoofMat);
    hoof.position.set(0, -0.44, 0.012);

    lower.add(cannon, sock, hoof);
    upper.add(upperMesh, joint, lower);
    bodyGroup.add(upper);
    return { upper, lower };
  };

  const flLeg = makeHorseLeg(-0.21, 0.58, false, true);
  const frLeg = makeHorseLeg(0.21, 0.58, false, false);
  const blLeg = makeHorseLeg(-0.22, -0.58, true, false);
  const brLeg = makeHorseLeg(0.22, -0.58, true, true);

  // Arched Neck, Flowing Mane, Sculpted Head & Bridle
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.32, 0.64);

  const neckGeo = new THREE.CylinderGeometry(0.145, 0.255, 0.78, 12);
  neckGeo.scale(0.84, 1.0, 1.05);
  const neck = new THREE.Mesh(neckGeo, coatMat);
  neck.position.set(0, 0.33, 0.2);
  neck.rotation.x = 0.56;
  neck.castShadow = true;

  // Flowing layered mane tufts along neck crest
  const maneLockGeo = new THREE.CapsuleGeometry(0.048, 0.14, 4, 8);
  for (let m = 0; m < 6; m++) {
    const t = m / 5;
    const tuft = new THREE.Mesh(maneLockGeo, maneMat);
    tuft.position.set(0.055, 0.14 + t * 0.5, -0.02 + t * 0.3);
    tuft.rotation.set(0.55, 0, -0.35);
    headPivot.add(tuft);
  }

  // Sculpted Skull + Tapered Muzzle + Blaze + Eyes + Ears + Leather Bridle
  const skullGeo = new THREE.SphereGeometry(0.165, 14, 12);
  skullGeo.scale(0.86, 0.92, 1.25);
  const skull = new THREE.Mesh(skullGeo, coatMat);
  skull.position.set(0, 0.63, 0.44);
  skull.rotation.x = 0.42;
  skull.castShadow = true;

  const snoutGeo = new THREE.CylinderGeometry(0.088, 0.135, 0.42, 12);
  snoutGeo.scale(0.88, 0.95, 1.0);
  const snout = new THREE.Mesh(snoutGeo, coatMat);
  snout.position.set(0, 0.49, 0.62);
  snout.rotation.x = 1.98;
  snout.castShadow = true;

  const muzzleTipGeo = new THREE.SphereGeometry(0.088, 10, 10);
  muzzleTipGeo.scale(0.9, 0.85, 1.05);
  const muzzleTip = new THREE.Mesh(muzzleTipGeo, darkCoatMat);
  muzzleTip.position.set(0, 0.41, 0.81);

  const blazeGeo = new THREE.BoxGeometry(0.045, 0.02, 0.34);
  const blaze = new THREE.Mesh(blazeGeo, whiteBlazeMat);
  blaze.position.set(0, 0.57, 0.64);
  blaze.rotation.x = 0.45;

  const eyeGeo = new THREE.SphereGeometry(0.026, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.118, 0.63, 0.5);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.118, 0.63, 0.5);

  const earGeo = new THREE.ConeGeometry(0.042, 0.15, 7);
  const earL = new THREE.Mesh(earGeo, coatMat);
  earL.position.set(-0.085, 0.8, 0.36);
  earL.rotation.set(0.15, 0, 0.16);
  const earR = new THREE.Mesh(earGeo, coatMat);
  earR.position.set(0.085, 0.8, 0.36);
  earR.rotation.set(0.15, 0, -0.16);

  const nosebandGeo = new THREE.TorusGeometry(0.105, 0.013, 6, 14);
  nosebandGeo.scale(0.88, 1.05, 1.0);
  const noseband = new THREE.Mesh(nosebandGeo, bridleMat);
  noseband.position.set(0, 0.46, 0.72);
  noseband.rotation.x = 0.42;

  const cheekStrapGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.34, 6);
  for (const cx of [-0.11, 0.11]) {
    const cs = new THREE.Mesh(cheekStrapGeo, bridleMat);
    cs.position.set(cx, 0.57, 0.57);
    cs.rotation.x = 1.98;
    headPivot.add(cs);
  }

  headPivot.add(neck, skull, snout, muzzleTip, blaze, eyeL, eyeR, earL, earR, noseband);
  disposables.push(
    neckGeo,
    maneLockGeo,
    skullGeo,
    snoutGeo,
    muzzleTipGeo,
    blazeGeo,
    eyeGeo,
    earGeo,
    nosebandGeo,
    cheekStrapGeo
  );

  // Flowing Multi-Lock Horse Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.32, -0.84);
  const tailMainGeo = new THREE.ConeGeometry(0.11, 0.78, 9);
  tailMainGeo.rotateX(Math.PI);
  const tailMain = new THREE.Mesh(tailMainGeo, maneMat);
  tailMain.position.set(0, -0.34, -0.09);
  tailMain.rotation.x = 0.26;
  tailMain.castShadow = true;

  const tailTipGeo = new THREE.CapsuleGeometry(0.055, 0.38, 4, 8);
  const tailTip = new THREE.Mesh(tailTipGeo, maneMat);
  tailTip.position.set(0, -0.62, -0.16);
  tailTip.rotation.x = 0.2;

  tailPivot.add(tailMain, tailTip);
  bodyGroup.add(headPivot, tailPivot);
  disposables.push(tailMainGeo, tailTipGeo);

  return {
    root,
    visual,
    bodyGroup,
    headPivot,
    tailPivot,
    flLegPivot: flLeg.upper,
    frLegPivot: frLeg.upper,
    blLegPivot: blLeg.upper,
    brLegPivot: brLeg.upper,
    flLowerPivot: flLeg.lower,
    frLowerPivot: frLeg.lower,
    blLowerPivot: blLeg.lower,
    brLowerPivot: brLeg.lower,
    saddleSeat,
    shadowPlane,
  };
}
