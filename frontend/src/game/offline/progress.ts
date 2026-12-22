import { DIFFICULTIES, type Difficulty } from './offlineTypes';

export interface Progress {
  coins: number;
  bestScore: number;
  difficulty: Difficulty;
}

const KEY = 'hide-and-seek-progress';

export function loadProgress(): Progress {
  let saved: Partial<Progress> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    // Storage blocked or corrupt: start fresh
  }
  return {
    coins: Number(saved.coins) || 0,
    bestScore: Number(saved.bestScore) || 0,
    difficulty:
      saved.difficulty && saved.difficulty in DIFFICULTIES ? saved.difficulty : 'medium',
  };
}

export function saveProgress(progress: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Storage blocked (private mode): progress lasts only for this visit
  }
}
