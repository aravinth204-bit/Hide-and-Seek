export type HatStyle = 'none' | 'cap' | 'crown';
export type CharacterGender = 'boy' | 'girl';

export interface CharacterCustomization {
  gender: CharacterGender;
  outfitColor: string;
  skinColor: string;
  visorGlow: string;
  hat: HatStyle;
}

export const OUTFIT_COLORS = [
  { label: 'Purple', value: '#6d28d9' },
  { label: 'Cyan', value: '#0284c7' },
  { label: 'Crimson', value: '#dc2626' },
  { label: 'Emerald', value: '#059669' },
  { label: 'Amber', value: '#d97706' },
];

export const SKIN_COLORS = [
  { label: 'Light', value: '#f8d5b0' },
  { label: 'Warm', value: '#f1c27d' },
  { label: 'Tan', value: '#c68642' },
  { label: 'Deep', value: '#8d5524' },
];

export const VISOR_GLOW_COLORS = [
  { label: 'Cyan', value: '#22d3ee' },
  { label: 'Pink', value: '#f472b6' },
  { label: 'Lime', value: '#4ade80' },
  { label: 'Gold', value: '#facc15' },
];

export const DEFAULT_CUSTOMIZATION: CharacterCustomization = {
  gender: 'boy',
  outfitColor: '#6d28d9',
  skinColor: '#f1c27d',
  visorGlow: '#22d3ee',
  hat: 'none',
};
