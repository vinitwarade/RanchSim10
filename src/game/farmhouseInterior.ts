import * as THREE from 'three';
import { createWoodPlankTexture, createWovenRugTexture } from './textures';
import type { BoxCollider, InteractableTarget } from './types';

export const INTERIOR_ORIGIN = new THREE.Vector3(240, 0, 0);
export const INTERIOR_BOUNDS = {
  minX: INTERIOR_ORIGIN.x - 5.9,
  maxX: INTERIOR_ORIGIN.x + 5.9,
  minZ: INTERIOR_ORIGIN.z - 4.4,
  maxZ: INTERIOR_ORIGIN.z + 4.4,
};

export interface FarmhouseInteriorResult {
  root: THREE.Group;
  colliders: BoxCollider[];
  interactables: InteractableTarget[];
  hearthLight: THREE.PointLight;
  emberMat: THREE.MeshStandardMaterial;
  interiorDoorPivot: THREE.Group;
}

export function buildFarmhouseInterior(
  scene: THREE.Scene,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): FarmhouseInteriorResult {
  const root = new THREE.Group();
  root.position.copy(INTERIOR_ORIGIN);
  root.visible = false;
  scene.add(root);

  const colliders: BoxCollider[] = [];
  const interactables: InteractableTarget[] = [];

  const registerBox = (id: string, localX: number, localZ: number, w: number, d: number) => {
    const wx = INTERIOR_ORIGIN.x + localX;
    const wz = INTERIOR_ORIGIN.z + localZ;
    colliders.push({
      id,
      minX: wx - w * 0.5,
      maxX: wx + w * 0.5,
      minZ: wz - d * 0.5,
      maxZ: wz + d * 0.5,
    });
  };

  // Materials
  const floorTex = createWoodPlankTexture('#a76e3f', '#6b401e', maxAnisotropy, 5, 4);
  const darkWoodTex = createWoodPlankTexture('#6e4425', '#422613', maxAnisotropy, 2, 2);
  const rugTex = createWovenRugTexture(maxAnisotropy);

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f3ead9', roughness: 0.88 });
  const wainscotMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.78 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: '#e6dbc5', roughness: 0.9 });
  const beamMat = new THREE.MeshStandardMaterial({ color: '#5c3920', roughness: 0.84 });
  const furnitureWoodMat = new THREE.MeshStandardMaterial({ color: '#7b4d2b', roughness: 0.68 });
  const fabricGreenMat = new THREE.MeshStandardMaterial({ color: '#4d735a', roughness: 0.86 });
  const fabricCreamMat = new THREE.MeshStandardMaterial({ color: '#efe5d2', roughness: 0.84 });
  const quiltMat = new THREE.MeshStandardMaterial({ color: '#b54d3c', roughness: 0.84 });
  const rugMat = new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#7f786e', roughness: 0.92, flatShading: true });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.45, metalness: 0.68 });
  const copperMat = new THREE.MeshStandardMaterial({ color: '#c46f3b', roughness: 0.28, metalness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e6b84c', roughness: 0.25, metalness: 0.85 });
  const counterTopMat = new THREE.MeshStandardMaterial({ color: '#dcd2c0', roughness: 0.52 });
  const windowDayMat = new THREE.MeshStandardMaterial({
    color: '#cce9ff',
    emissive: '#9bd2ff',
    emissiveIntensity: 0.48,
    roughness: 0.2,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#ff6e1e',
    emissive: '#ff5200',
    emissiveIntensity: 1.5,
    roughness: 0.4,
  });
  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: '#fff1d0',
    emissive: '#ffd584',
    emissiveIntensity: 0.75,
    roughness: 0.45,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: '#f5f2eb', roughness: 0.35 });
  const plantLeafMat = new THREE.MeshStandardMaterial({ color: '#428743', roughness: 0.8 });

  disposables.push(
    floorTex,
    darkWoodTex,
    rugTex,
    floorMat,
    wallMat,
    wainscotMat,
    ceilingMat,
    beamMat,
    furnitureWoodMat,
    fabricGreenMat,
    fabricCreamMat,
    quiltMat,
    rugMat,
    stoneMat,
    ironMat,
    copperMat,
    brassMat,
    counterTopMat,
    windowDayMat,
    emberMat,
    lampShadeMat,
    ceramicMat,
    plantLeafMat
  );

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true,
    receive = true
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    root.add(m);
    disposables.push(g);
    return m;
  };

  // Floor, Ceiling & Timber Beams (13m x 10m interior)
  addBox(13.2, 0.2, 10.2, 0, -0.1, 0, floorMat, false, true);
  addBox(13.2, 0.2, 10.2, 0, 3.7, 0, ceilingMat, false, false);
  for (const bx of [-4.2, 0, 4.2]) {
    addBox(0.24, 0.22, 10.0, bx, 3.5, 0, beamMat, false, false);
  }

  // Outer Walls + Wood Wainscoting
  addBox(13.2, 3.6, 0.25, 0, 1.8, -5.0, wallMat, false, true); // North
  addBox(13.0, 1.05, 0.06, 0, 0.52, -4.85, wainscotMat, false, true);

  addBox(13.2, 3.6, 0.25, 0, 1.8, 5.0, wallMat, false, true); // South (front wall)
  addBox(13.0, 1.05, 0.06, 0, 0.52, 4.85, wainscotMat, false, true);

  addBox(0.25, 3.6, 10.2, -6.5, 1.8, 0, wallMat, false, true); // West
  addBox(0.06, 1.05, 10.0, -6.35, 0.52, 0, wainscotMat, false, true);

  addBox(0.25, 3.6, 10.2, 6.5, 1.8, 0, wallMat, false, true); // East
  addBox(0.06, 1.05, 10.0, 6.35, 0.52, 0, wainscotMat, false, true);

  // Sunlit Interior Windows
  addBox(1.8, 1.25, 0.08, -3.5, 2.0, 4.85, windowDayMat, false, false);
  addBox(1.8, 1.25, 0.08, 3.5, 2.0, 4.85, windowDayMat, false, false);
  addBox(0.08, 1.25, 1.9, 6.35, 2.0, 1.2, windowDayMat, false, false);
  addBox(1.8, 1.25, 0.08, 2.6, 2.0, -4.85, windowDayMat, false, false);

  // Interior Front Door + Frame + Welcome Mat (South Center x=0, z=4.84)
  addBox(1.5, 2.4, 0.14, 0, 1.2, 4.86, beamMat, false, false);
  const interiorDoorPivot = new THREE.Group();
  interiorDoorPivot.position.set(-0.62, 0, 4.82);
  const intDoorGeo = new THREE.BoxGeometry(1.24, 2.25, 0.08);
  const intDoorMesh = new THREE.Mesh(intDoorGeo, furnitureWoodMat);
  intDoorMesh.position.set(0.62, 1.125, 0);
  const intKnobGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const intKnob = new THREE.Mesh(intKnobGeo, brassMat);
  intKnob.position.set(1.08, 1.05, -0.06);
  interiorDoorPivot.add(intDoorMesh, intKnob);
  root.add(interiorDoorPivot);
  disposables.push(intDoorGeo, intKnobGeo);
  addBox(1.4, 0.03, 0.85, 0, 0.015, 4.2, rugMat, false, true);

  // =========================================================================
  // LIVING ROOM (West / South-West)
  // =========================================================================
  // Stone Fireplace on West Wall (x = -5.85, z = 1.6)
  addBox(1.1, 1.45, 2.2, -5.85, 0.72, 1.6, stoneMat);
  addBox(0.85, 2.15, 1.5, -5.95, 2.52, 1.6, stoneMat);
  addBox(1.22, 0.14, 2.38, -5.8, 1.48, 1.6, beamMat); // Mantel
  addBox(0.32, 0.52, 1.05, -5.42, 0.28, 1.6, emberMat, false, false); // Glowing logs/embers
  // Framed landscape painting above mantel
  addBox(0.08, 0.78, 1.05, -5.5, 2.25, 1.6, beamMat, false, false);
  addBox(0.09, 0.62, 0.88, -5.48, 2.25, 1.6, fabricGreenMat, false, false);
  registerBox('int_fireplace', -5.8, 1.6, 1.3, 2.3);

  // Woven Living Room Rug
  addBox(3.4, 0.02, 3.8, -3.3, 0.01, 1.6, rugMat, false, true);

  // Cozy 2-Seater Sofa facing fireplace (x = -1.9, z = 1.6)
  addBox(0.95, 0.42, 2.3, -1.9, 0.24, 1.6, fabricGreenMat); // Base
  addBox(0.24, 0.62, 2.3, -1.52, 0.65, 1.6, fabricGreenMat); // Backrest
  addBox(0.95, 0.34, 0.22, -1.9, 0.5, 0.55, fabricGreenMat); // Arm L
  addBox(0.95, 0.34, 0.22, -1.9, 0.5, 2.65, fabricGreenMat); // Arm R
  addBox(0.28, 0.28, 0.34, -1.72, 0.56, 1.05, quiltMat); // Throw pillow 1
  addBox(0.28, 0.28, 0.34, -1.72, 0.56, 2.15, fabricCreamMat); // Throw pillow 2
  registerBox('int_sofa', -1.85, 1.6, 1.05, 2.4);

  // Oak Coffee Table (x = -3.45, z = 1.6)
  addBox(0.85, 0.08, 1.35, -3.45, 0.44, 1.6, furnitureWoodMat);
  for (const lx of [-0.34, 0.34]) {
    for (const lz of [-0.56, 0.56]) {
      addBox(0.08, 0.42, 0.08, -3.45 + lx, 0.21, 1.6 + lz, furnitureWoodMat);
    }
  }
  // Vase + flower + mug on coffee table
  const vaseGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.24, 10);
  const vase = new THREE.Mesh(vaseGeo, ceramicMat);
  vase.position.set(-3.45, 0.6, 1.55);
  const plantGeo = new THREE.DodecahedronGeometry(0.14);
  const plant = new THREE.Mesh(plantGeo, plantLeafMat);
  plant.position.set(-3.45, 0.78, 1.55);
  root.add(vase, plant);
  disposables.push(vaseGeo, plantGeo);
  registerBox('int_coffeetable', -3.45, 1.6, 0.9, 1.4);

  // Reading Armchair (x = -3.4, z = 3.85)
  addBox(0.95, 0.42, 0.95, -3.4, 0.24, 3.85, fabricCreamMat);
  addBox(0.95, 0.62, 0.22, -3.4, 0.65, 4.22, fabricCreamMat);
  registerBox('int_armchair', -3.4, 3.85, 1.0, 1.0);

  // =========================================================================
  // BEDROOM ALCOVE (North-West)
  // =========================================================================
  // Decorative Partition Timber Wall separating Living Room & Bedroom
  addBox(4.3, 3.5, 0.2, -4.3, 1.75, -0.8, wallMat, false, true);
  addBox(4.3, 1.0, 0.24, -4.3, 0.5, -0.8, wainscotMat, false, true);
  registerBox('int_partition', -4.3, -0.8, 4.35, 0.3);

  // Timber Double Bed (x = -4.6, z = -3.4)
  addBox(2.25, 0.34, 1.68, -4.6, 0.22, -3.4, furnitureWoodMat); // Frame
  addBox(0.14, 1.15, 1.72, -5.68, 0.6, -3.4, beamMat); // Headboard
  addBox(2.05, 0.22, 1.54, -4.55, 0.46, -3.4, fabricCreamMat); // Mattress
  addBox(1.45, 0.25, 1.58, -4.2, 0.49, -3.4, quiltMat); // Patchwork quilt
  addBox(0.36, 0.14, 0.56, -5.3, 0.62, -3.0, fabricCreamMat); // Pillow 1
  addBox(0.36, 0.14, 0.56, -5.3, 0.62, -3.8, fabricCreamMat); // Pillow 2
  registerBox('int_bed', -4.6, -3.4, 2.3, 1.75);

  // Nightstand + Bedside Lamp (x = -5.45, z = -1.9)
  addBox(0.58, 0.62, 0.58, -5.45, 0.31, -1.9, furnitureWoodMat);
  addBox(0.12, 0.22, 0.12, -5.45, 0.72, -1.9, brassMat, false, false);
  const shadeGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.22, 12);
  const shade = new THREE.Mesh(shadeGeo, lampShadeMat);
  shade.position.set(-5.45, 0.9, -1.9);
  root.add(shade);
  disposables.push(shadeGeo);
  registerBox('int_nightstand', -5.45, -1.9, 0.65, 0.65);

  // Oak Wardrobe (x = -2.8, z = -4.35)
  addBox(1.5, 2.15, 0.68, -2.8, 1.08, -4.35, beamMat);
  addBox(0.06, 0.18, 0.06, -2.9, 1.1, -3.98, brassMat, false, false);
  addBox(0.06, 0.18, 0.06, -2.7, 1.1, -3.98, brassMat, false, false);
  registerBox('int_wardrobe', -2.8, -4.35, 1.55, 0.75);

  // =========================================================================
  // COUNTRY KITCHEN & DINING (East Side)
  // =========================================================================
  // Cast-Iron Country Stove + Copper Pot (x = 4.6, z = -4.2)
  addBox(1.25, 0.92, 0.92, 4.6, 0.46, -4.2, ironMat);
  addBox(1.15, 0.55, 0.14, 4.6, 1.18, -4.58, ironMat);
  const potGeo = new THREE.CylinderGeometry(0.18, 0.16, 0.2, 12);
  const pot = new THREE.Mesh(potGeo, copperMat);
  pot.position.set(4.35, 1.02, -4.15);
  const kettleGeo = new THREE.SphereGeometry(0.14, 10, 10);
  const kettle = new THREE.Mesh(kettleGeo, quiltMat);
  kettle.position.set(4.85, 1.02, -4.18);
  root.add(pot, kettle);
  disposables.push(potGeo, kettleGeo);
  registerBox('int_stove', 4.6, -4.2, 1.35, 1.0);

  // Kitchen Counter, Sink & Dish Shelf along East Wall (x = 5.78, z = -2.2)
  addBox(0.95, 0.9, 3.4, 5.78, 0.45, -2.2, furnitureWoodMat);
  addBox(1.02, 0.08, 3.46, 5.78, 0.92, -2.2, counterTopMat);
  addBox(0.62, 0.08, 0.85, 5.78, 0.94, -1.6, ironMat); // Sink basin
  addBox(0.32, 0.08, 2.2, 6.1, 2.05, -2.2, furnitureWoodMat, false, false); // Shelf
  registerBox('int_counter', 5.78, -2.2, 1.05, 3.5);

  // Country Dining Table + Chairs + Bread Basket (x = 2.8, z = 1.4)
  addBox(1.75, 0.08, 1.15, 2.8, 0.78, 1.4, furnitureWoodMat);
  for (const lx of [-0.72, 0.72]) {
    for (const lz of [-0.46, 0.46]) {
      addBox(0.1, 0.76, 0.1, 2.8 + lx, 0.38, 1.4 + lz, furnitureWoodMat);
    }
  }
  addBox(1.65, 0.02, 0.42, 2.8, 0.83, 1.4, quiltMat, false, false);
  // Fruit / bread bowl
  const bowlGeo = new THREE.CylinderGeometry(0.22, 0.14, 0.1, 10);
  const bowl = new THREE.Mesh(bowlGeo, ceramicMat);
  bowl.position.set(2.8, 0.88, 1.4);
  root.add(bowl);
  disposables.push(bowlGeo);

  // Two dining chairs
  for (const cz of [0.45, 2.35]) {
    addBox(0.5, 0.08, 0.5, 2.8, 0.46, cz, furnitureWoodMat);
    addBox(0.5, 0.54, 0.08, 2.8, 0.75, cz + (cz < 1.4 ? -0.22 : 0.22), furnitureWoodMat);
  }
  registerBox('int_dining', 2.8, 1.4, 1.85, 2.2);

  // Warm Interior Lighting (Chandelier + Kitchen + Hearth Glow)
  const mainRoomLight = new THREE.PointLight('#ffe2b8', 1.45, 18, 1.3);
  mainRoomLight.position.set(-0.5, 3.15, 0.5);
  const kitchenLight = new THREE.PointLight('#fff0d2', 1.1, 14, 1.4);
  kitchenLight.position.set(4.0, 3.1, -2.0);
  const hearthLight = new THREE.PointLight('#ff8f3f', 1.35, 10, 1.6);
  hearthLight.position.set(-4.8, 0.75, 1.6);
  root.add(mainRoomLight, kitchenLight, hearthLight);

  // Brass Pendant Chandelier
  addBox(0.06, 0.55, 0.06, -0.5, 3.35, 0.5, brassMat, false, false);
  addBox(0.7, 0.06, 0.7, -0.5, 3.08, 0.5, brassMat, false, false);

  // Interactive Household Objects
  interactables.push(
    {
      id: 'interior_exit_door',
      title: 'Front Door',
      subtitle: 'Step Outside',
      description: 'Open the front door and head back out onto Grandpa’s Ranch.',
      soundType: 'wood',
      position: new THREE.Vector3(INTERIOR_ORIGIN.x, 0, INTERIOR_ORIGIN.z + 4.35),
      radius: 2.3,
      actionLabel: 'Exit to Ranch',
    },
    {
      id: 'interior_kitchen_stove',
      title: 'Country Kitchen Stove',
      subtitle: 'Home-Cooked Meal',
      description: 'Enjoy a warm farmhouse meal to restore +30 Health and +45 Stamina.',
      soundType: 'coin',
      position: new THREE.Vector3(INTERIOR_ORIGIN.x + 4.4, 0, INTERIOR_ORIGIN.z - 3.3),
      radius: 2.4,
      actionLabel: 'Eat Warm Meal',
    },
    {
      id: 'interior_bedroom_bed',
      title: 'Farmhouse Bed',
      subtitle: 'Sleep Until Morning',
      description: 'Rest until 8:00 AM next morning, fully restoring health, stamina, and refreshing market prices.',
      soundType: 'coin',
      position: new THREE.Vector3(INTERIOR_ORIGIN.x - 3.6, 0, INTERIOR_ORIGIN.z - 2.6),
      radius: 2.5,
      actionLabel: 'Sleep Until Morning',
    },
    {
      id: 'interior_fireplace',
      title: 'Stone Hearth Fireplace',
      subtitle: 'Cozy Living Room',
      description: 'Crackling oak logs keep Grandpa’s farmhouse warm and welcoming.',
      soundType: 'wood',
      position: new THREE.Vector3(INTERIOR_ORIGIN.x - 4.7, 0, INTERIOR_ORIGIN.z + 1.6),
      radius: 2.2,
      actionLabel: 'Warm by Hearth',
    }
  );

  return {
    root,
    colliders,
    interactables,
    hearthLight,
    emberMat,
    interiorDoorPivot,
  };
}
