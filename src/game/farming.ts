import * as THREE from 'three';
import { groundHeightAt } from './terrain';
import type { CropPlotRecord, CropStage, CropType } from './types';

export interface CropInfo {
  type: CropType;
  label: string;
  seedCost: number;
  sellPrice: number;
  growthRatePerSec: number;
}

export const CROP_CATALOG: Record<CropType, CropInfo> = {
  wheat: {
    type: 'wheat',
    label: 'Wheat',
    seedCost: 10,
    sellPrice: 28,
    growthRatePerSec: 6.5,
  },
  corn: {
    type: 'corn',
    label: 'Corn',
    seedCost: 15,
    sellPrice: 42,
    growthRatePerSec: 5.2,
  },
  grass: {
    type: 'grass',
    label: 'Pasture Grass',
    seedCost: 6,
    sellPrice: 18,
    growthRatePerSec: 8.5,
  },
  vegetables: {
    type: 'vegetables',
    label: 'Vegetables',
    seedCost: 18,
    sellPrice: 52,
    growthRatePerSec: 4.8,
  },
};

export interface LiveCropPlot {
  record: CropPlotRecord;
  worldPos: THREE.Vector3;
  soilMesh: THREE.Mesh;
  soilDryMat: THREE.MeshStandardMaterial;
  soilWetMat: THREE.MeshStandardMaterial;
  cropGroup: THREE.Group;
}

export function buildFarmingPlots(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>
): LiveCropPlot[] {
  return buildPlotGrid(scene, disposables, -6.5, 27.5, 0, true);
}

export function buildExpandedFarmingPlots(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>
): LiveCropPlot[] {
  return buildPlotGrid(scene, disposables, -21.5, 27.5, 8, false);
}

function buildPlotGrid(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>,
  originX: number,
  originZ: number,
  startIndex: number,
  seedStarter: boolean
): LiveCropPlot[] {
  const plots: LiveCropPlot[] = [];

  const borderMat = new THREE.MeshStandardMaterial({ color: '#8a5d36', roughness: 0.9 });
  const borderGeo = new THREE.BoxGeometry(3.2, 0.18, 3.2);
  const soilGeo = new THREE.BoxGeometry(2.85, 0.14, 2.85);
  disposables.push(borderMat, borderGeo, soilGeo);

  const spacing = 3.8;

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const localIdx = row * 4 + col;
      const idx = startIndex + localIdx;
      const px = originX + col * spacing;
      const pz = originZ + row * spacing;
      const py = groundHeightAt(px, pz);

      const soilDryMat = new THREE.MeshStandardMaterial({ color: '#7a5233', roughness: 0.95 });
      const soilWetMat = new THREE.MeshStandardMaterial({ color: '#472d1b', roughness: 0.65 });
      disposables.push(soilDryMat, soilWetMat);

      const plotGroup = new THREE.Group();
      plotGroup.position.set(px, py, pz);

      const border = new THREE.Mesh(borderGeo, borderMat);
      border.position.y = 0.08;
      border.receiveShadow = true;
      border.castShadow = true;

      const soilMesh = new THREE.Mesh(soilGeo, soilDryMat);
      soilMesh.position.y = 0.13;
      soilMesh.receiveShadow = true;

      const cropGroup = new THREE.Group();
      cropGroup.position.y = 0.2;

      plotGroup.add(border, soilMesh, cropGroup);
      scene.add(plotGroup);

      const starterCrop: CropType | null =
        seedStarter ? (localIdx === 0 ? 'wheat' : localIdx === 1 ? 'corn' : null) : null;
      const starterStage: CropStage =
        seedStarter ? (localIdx === 0 ? 'ready' : localIdx === 1 ? 'growing' : 'empty') : 'empty';
      const starterProgress = seedStarter ? (localIdx === 0 ? 100 : localIdx === 1 ? 58 : 0) : 0;

      const plot: LiveCropPlot = {
        record: {
          id: `plot_${idx}`,
          index: idx,
          crop: starterCrop,
          stage: starterStage,
          watered: seedStarter && localIdx === 1,
          progress: starterProgress,
        },
        worldPos: new THREE.Vector3(px, py, pz),
        soilMesh,
        soilDryMat,
        soilWetMat,
        cropGroup,
      };

      syncCropPlotVisual(plot);
      plots.push(plot);
    }
  }

  return plots;
}

export function syncCropPlotVisual(plot: LiveCropPlot): void {
  plot.soilMesh.material = plot.record.watered ? plot.soilWetMat : plot.soilDryMat;

  // Clear previous crop meshes cleanly
  while (plot.cropGroup.children.length > 0) {
    const child = plot.cropGroup.children[0];
    plot.cropGroup.remove(child);
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  }

  const { crop, stage } = plot.record;
  if (!crop || stage === 'empty') return;

  const offsets = [
    [-0.75, -0.75],
    [0, -0.75],
    [0.75, -0.75],
    [-0.75, 0],
    [0, 0],
    [0.75, 0],
    [-0.75, 0.75],
    [0, 0.75],
    [0.75, 0.75],
  ];

  const greenMat = new THREE.MeshStandardMaterial({ color: '#58b347', roughness: 0.85 });
  const ripeColor =
    crop === 'wheat'
      ? '#eab338'
      : crop === 'corn'
      ? '#f5cb3b'
      : crop === 'grass'
      ? '#3fa340'
      : '#f06735';
  const ripeMat = new THREE.MeshStandardMaterial({ color: ripeColor, roughness: 0.75 });

  if (stage === 'planted') {
    const geo = new THREE.ConeGeometry(0.08, 0.24, 5);
    for (const [ox, oz] of offsets) {
      const m = new THREE.Mesh(geo, greenMat);
      m.position.set(ox, 0.12, oz);
      plot.cropGroup.add(m);
    }
  } else if (stage === 'growing') {
    const h = crop === 'corn' ? 0.65 : 0.42;
    const geo = new THREE.CylinderGeometry(0.06, 0.09, h, 6);
    for (const [ox, oz] of offsets) {
      const m = new THREE.Mesh(geo, greenMat);
      m.position.set(ox, h * 0.5, oz);
      m.castShadow = true;
      plot.cropGroup.add(m);
    }
  } else if (stage === 'ready') {
    if (crop === 'vegetables') {
      const bulbGeo = new THREE.DodecahedronGeometry(0.2, 0);
      const leafGeo = new THREE.ConeGeometry(0.14, 0.28, 5);
      for (const [ox, oz] of offsets) {
        const bulb = new THREE.Mesh(bulbGeo, ripeMat);
        bulb.position.set(ox, 0.12, oz);
        bulb.castShadow = true;
        const leaf = new THREE.Mesh(leafGeo, greenMat);
        leaf.position.set(ox, 0.34, oz);
        plot.cropGroup.add(bulb, leaf);
      }
    } else {
      const stalkH = crop === 'corn' ? 1.15 : crop === 'wheat' ? 0.8 : 0.5;
      const stalkGeo = new THREE.CylinderGeometry(0.07, 0.1, stalkH, 6);
      const topGeo = new THREE.BoxGeometry(0.18, 0.26, 0.18);
      for (const [ox, oz] of offsets) {
        const stalk = new THREE.Mesh(stalkGeo, crop === 'grass' ? ripeMat : greenMat);
        stalk.position.set(ox, stalkH * 0.5, oz);
        stalk.castShadow = true;
        plot.cropGroup.add(stalk);

        if (crop !== 'grass') {
          const ear = new THREE.Mesh(topGeo, ripeMat);
          ear.position.set(ox, stalkH - 0.1, oz);
          ear.castShadow = true;
          plot.cropGroup.add(ear);
        }
      }
    }
  }
}
