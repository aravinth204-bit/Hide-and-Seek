import { SKINS } from './skins';
import type { Skin } from './skins';

/** What a player looks like. All models share one skeleton, so every animation fits every one. */
export interface Look {
  url: string;
  /** Clip to stand around with */
  idle: string;
  height: number;
  /** Repaints the clothes; only the main character's texture supports it */
  skin?: Skin;
}

export const MAIN_CHARACTER_URL = '/models/character.glb';

export const MAIN_LOOK: Look = { url: MAIN_CHARACTER_URL, idle: 'idle', height: 1.65 };

const person = (name: string, idle: string, height: number): Look => ({
  url: `/models/people/${name}.glb`,
  idle,
  height,
});

/** One for each name in BOT_NAMES, in the same order */
export const BOT_LOOKS: Look[] = [
  person('boy', 'breathing', 1.65), // Karthik
  person('girl', 'bored', 1.65), // Priya
  person('tattoo', 'ninja', 1.85), // Arjun
  person('jeans', 'happy', 1.8), // Divya
  person('hoodie', 'sad', 1.85), // Vicky
  person('shirt', 'looking', 1.8), // Meena
  person('formal', 'taunt', 1.85), // Surya
  person('sweater', 'watching', 1.8), // Anitha
  { ...MAIN_LOOK, idle: 'pointing', skin: SKINS.find((s) => s.id === 'sunset') }, // Bala
];
