import { isMobileDevice } from './device';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type CameraDistance = 'near' | 'normal' | 'far';

export interface GameSettings {
  /** 0..100 */
  masterVolume: number;
  sfx: boolean;
  music: boolean;
  graphics: GraphicsQuality;
  camera: CameraDistance;
}

export const GRAPHICS: Record<
  GraphicsQuality,
  { maxDpr: number; shadows: boolean; antialias: boolean; townspeople: number; raindrops: number }
> = {
  low: { maxDpr: 1, shadows: false, antialias: false, townspeople: 3, raindrops: 900 },
  medium: { maxDpr: 1.5, shadows: false, antialias: false, townspeople: 4, raindrops: 1800 },
  high: { maxDpr: 1.5, shadows: true, antialias: true, townspeople: 6, raindrops: 3000 },
};

/** Multiplies the default camera distance */
export const CAMERA_SCALE: Record<CameraDistance, number> = {
  near: 0.75,
  normal: 1,
  far: 1.3,
};

const KEY = 'hide-and-seek-settings';

function load(): GameSettings {
  let saved: Partial<GameSettings> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    // Storage blocked or corrupt: use defaults
  }
  const volume = Number(saved.masterVolume ?? 75);
  return {
    masterVolume: Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) : 75,
    sfx: saved.sfx !== false,
    music: saved.music !== false,
    graphics:
      saved.graphics && saved.graphics in GRAPHICS
        ? saved.graphics
        : isMobileDevice()
        ? 'medium'
        : 'high',
    camera: saved.camera && saved.camera in CAMERA_SCALE ? saved.camera : 'normal',
  };
}

let current = load();

export const getSettings = () => current;

export function saveSettings(next: GameSettings) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked (private mode): settings last only for this visit
  }
}
