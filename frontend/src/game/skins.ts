import { CanvasTexture, type MeshStandardMaterial, type Texture } from 'three';

export interface Skin {
  id: string;
  name: string;
  /** Coins */
  price: number;
  cap: string;
  jacket: string;
  shorts: string;
}

/** Colours the model file ships with */
export const CLASSIC_SKIN: Skin = {
  id: 'classic',
  name: 'Classic',
  price: 0,
  cap: '#b01212',
  jacket: '#2a7a2c',
  shorts: '#4560b0',
};

export const SKINS: Skin[] = [
  CLASSIC_SKIN,
  { id: 'ocean', name: 'Ocean', price: 40, cap: '#0891b2', jacket: '#1d4ed8', shorts: '#e2e8f0' },
  { id: 'sunset', name: 'Sunset', price: 60, cap: '#f97316', jacket: '#facc15', shorts: '#9f1239' },
  { id: 'royal', name: 'Royal', price: 80, cap: '#eab308', jacket: '#7e22ce', shorts: '#3b0764' },
  { id: 'ninja', name: 'Ninja', price: 120, cap: '#1f2937', jacket: '#111827', shorts: '#dc2626' },
  { id: 'candy', name: 'Candy', price: 160, cap: '#ec4899', jacket: '#f9a8d4', shorts: '#22d3ee' },
  { id: 'neon', name: 'Neon', price: 200, cap: '#a3e635', jacket: '#d946ef', shorts: '#22d3ee' },
  { id: 'gold', name: 'Gold King', price: 500, cap: '#fbbf24', jacket: '#f59e0b', shorts: '#fef3c7' },
];

export const getSkin = (id: string): Skin => SKINS.find((s) => s.id === id) ?? CLASSIC_SKIN;

const ramp = (value: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * Repaints the clothes in the model's 1024x1024 texture. Each garment is found by its original
 * hue plus where it sits in the texture; its shading is kept by scaling the new colour.
 */
function paintSkin(source: Texture, skin: Skin): Texture {
  const image = source.image as ImageBitmap;
  const { width, height } = image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  const cap = rgb(skin.cap);
  const jacket = rgb(skin.jacket);
  const shorts = rgb(skin.shorts);

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max === min) continue;
    const saturation = (max - min) / max;
    const u = ((i / 4) % width) / width;
    const v = Math.floor(i / 4 / width) / height;

    let target: number[];
    let amount: number;
    let fullBrightness: number; // brightness of the garment where it is fully lit
    if (g === max) {
      target = jacket;
      amount = ramp(saturation, 0.2, 0.4);
      fullBrightness = 125;
    } else if (b === max) {
      if (u > 0.31 || v < 0.43) continue;
      target = shorts;
      amount = ramp(saturation, 0.15, 0.35);
      fullBrightness = 170;
    } else {
      // Hair and boots are red-brown too: only the bright red of the cap panels counts
      const isCapPanel = (u < 0.465 && v < 0.575) || (u > 0.755 && u < 0.895 && v < 0.29);
      if (!isCapPanel || (g - b) / (max - min) > 0.45) continue;
      target = cap;
      amount = ramp(saturation, 0.6, 0.75) * ramp(max, 110, 140);
      fullBrightness = 180;
    }

    const shade = max / fullBrightness;
    for (let c = 0; c < 3; c++) {
      const painted = Math.min(255, target[c] * shade);
      data[i + c] += (painted - data[i + c]) * amount;
    }
  }
  ctx.putImageData(pixels, 0, 0);

  const texture = new CanvasTexture(canvas);
  texture.flipY = source.flipY;
  texture.colorSpace = source.colorSpace;
  texture.wrapS = source.wrapS;
  texture.wrapT = source.wrapT;
  return texture;
}

const painted = new Map<string, MeshStandardMaterial>();

/** Material for a skin. Painted once per skin, then reused every round. */
export function skinMaterial(base: MeshStandardMaterial, skin: Skin): MeshStandardMaterial {
  if (skin.id === CLASSIC_SKIN.id || !base.map) return base;
  let material = painted.get(skin.id);
  if (!material) {
    material = base.clone();
    material.map = paintSkin(base.map, skin);
    painted.set(skin.id, material);
  }
  return material;
}
