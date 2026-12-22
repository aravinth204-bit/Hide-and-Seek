import type { MouseEvent } from 'react';

/**
 * Fires once per press, on pointer down. A plain onClick is not enough: browsers
 * send no click for a second finger while the first holds the joystick.
 * onClick only handles keyboard/screen-reader activation (detail === 0).
 */
export const press = (action: () => void) => ({
  onPointerDown: action,
  onClick: (e: MouseEvent) => {
    if (e.detail === 0) action();
  },
});
