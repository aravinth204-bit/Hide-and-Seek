import { CLASSIC_SKIN, SKINS } from '../skins';
import { GAME_MODES, type GameMode } from './freezeTag';
import { DIFFICULTIES, type Difficulty } from './offlineTypes';

export interface Progress {
  coins: number;
  bestScore: number;
  difficulty: Difficulty;
  mode: GameMode;
  rain: boolean;
  /** Skin being worn */
  skin: string;
  ownedSkins: string[];
}

const KEY = 'hide-and-seek-progress';

export function loadProgress(): Progress {
  let saved: Partial<Progress> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    // Storage blocked or corrupt: start fresh
  }
  const owned = Array.isArray(saved.ownedSkins) ? saved.ownedSkins : [];
  const ownedSkins = SKINS.map((s) => s.id).filter(
    (id) => id === CLASSIC_SKIN.id || owned.includes(id)
  );
  return {
    coins: Number(saved.coins) || 0,
    bestScore: Number(saved.bestScore) || 0,
    difficulty:
      saved.difficulty && saved.difficulty in DIFFICULTIES ? saved.difficulty : 'medium',
    mode: saved.mode && saved.mode in GAME_MODES ? saved.mode : 'freeze',
    rain: saved.rain === true,
    skin: saved.skin && ownedSkins.includes(saved.skin) ? saved.skin : CLASSIC_SKIN.id,
    ownedSkins,
  };
}

export function saveProgress(progress: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Storage blocked (private mode): progress lasts only for this visit
  }
}
