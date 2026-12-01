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

export function createSkinTexture(baseHex: string, blushHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
  grad.addColorStop(0, blushHex);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#6e3d28';
    ctx.fillRect((i * 53) % 256, (i * 97) % 256, 2, 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlaidShirtTexture(
  baseHex: string,
  stripeHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = stripeHex;
  for (let i = 0; i < 256; i += 32) {
    ctx.globalAlpha = 0.28;
    ctx.fillRect(i, 0, 10, 256);
    ctx.fillRect(0, i, 256, 10);
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#fff5e4';
    ctx.fillRect(i + 14, 0, 3, 256);
    ctx.fillRect(0, i + 14, 256, 3);
    ctx.fillStyle = stripeHex;
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDenimTexture(
  baseHex: string,
  weaveHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = weaveHex;
  ctx.globalAlpha = 0.16;
  for (let y = 0; y < 256; y += 3) {
    ctx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 6) {
    ctx.fillRect(x, 0, 2, 256);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLeatherTexture(
  baseHex: string,
  grainHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 480; i++) {
    const x = (i * 67) % 256;
    const y = (i * 113) % 256;
    ctx.fillStyle = grainHex;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHorseCoatTexture(
  baseHex: string,
  dappleHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 320; i++) {
    const x = (i * 47) % 256;
    const y = (i * 89) % 256;
    ctx.fillStyle = dappleHex;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.ellipse(x, y, 10 + (i % 6), 5 + (i % 4), 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = dappleHex;
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 240; i++) {
    const x = (i * 29) % 256;
    const y = (i * 41) % 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 9, y + 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFloralFabricTexture(
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 42; i++) {
    const x = (i * 59 + 18) % 256;
    const y = (i * 83 + 22) % 256;
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.55;
    for (let p = 0; p < 5; p++) {
      const a = (p * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fde68a';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWovenRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#9c4134';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#e7c98f';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 220, 220);

  ctx.strokeStyle = '#3f6a58';
  ctx.lineWidth = 6;
  ctx.strokeRect(34, 34, 188, 188);

  ctx.fillStyle = '#d99e4c';
  ctx.beginPath();
  ctx.moveTo(128, 62);
  ctx.lineTo(188, 128);
  ctx.lineTo(128, 194);
  ctx.lineTo(68, 128);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
