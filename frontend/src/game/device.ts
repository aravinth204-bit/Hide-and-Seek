export const isMobileDevice = (): boolean =>
  typeof window !== 'undefined' &&
  (window.innerWidth <= 900 || window.matchMedia('(pointer: coarse)').matches);
