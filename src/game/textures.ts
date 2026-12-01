import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createWoodPlankTexture(
  baseHex: string,
  grainHex: string,
  maxAnisotropy: number,
  repeatX = 2,
  repeatY = 2
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const plankHeight = 32;
  for (let y = 0; y < 256; y += plankHeight) {
    ctx.fillStyle = grainHex;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(0, y, 256, 3);

    ctx.globalAlpha = 0.08 + ((y * 17) % 10) * 0.01;
    ctx.fillRect(0, y + 4, 256, plankHeight - 4);

    ctx.globalAlpha = 0.16;
    for (let g = 0; g < 6; g++) {
      const gy = y + 6 + g * 4;
      ctx.fillRect(0, gy, 256, 1);
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoofShingleTexture(
  baseHex: string,
  shadowHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 6;
  const rh = 256 / rows;
  const cw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      ctx.fillStyle = shadowHex;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(x, y + rh - 3, cw - 2, 3);
      ctx.fillRect(x + cw - 2, y, 2, rh);
      ctx.globalAlpha = ((r + c) % 3) * 0.05;
      ctx.fillRect(x, y, cw - 2, rh - 3);
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGrassDetailTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle stylized painterly grass flecks (multiplied cleanly with vibrant vertex colors)
  for (let i = 0; i < 360; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const w = 2 + (i % 3);
    const h = 4 + (i % 4);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 240, 0.28)' : 'rgba(205, 232, 185, 0.22)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12, 18, 10, 0.55)');
  grad.addColorStop(0.6, 'rgba(12, 18, 10, 0.22)');
  grad.addColorStop(1, 'rgba(12, 18, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
