/** No-op where unsupported (iPhone browsers, desktop) */
export const vibrate = (pattern: number | number[]) => {
  navigator.vibrate?.(pattern);
};
