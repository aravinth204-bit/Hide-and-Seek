import { useSyncExternalStore } from 'react';

/** Chromium only, so missing from the DOM typings */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

let promptEvent: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function setPromptEvent(next: InstallPromptEvent | null) {
  promptEvent = next;
  listeners.forEach((notify) => notify());
}

/** Call once at startup: the browser offers installation only once, soon after load. */
export function setupPwa() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setPromptEvent(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => setPromptEvent(null));

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .catch((error: unknown) => console.warn('Offline support unavailable:', error));
    });
  }
}

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;

// iPads identify as Macs, but Macs have no touch screen
const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export type InstallMode = 'prompt' | 'ios-steps' | null;

/** How this browser can install the game, or null when it cannot or already has */
export function useInstallMode(): InstallMode {
  const event = useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => promptEvent
  );
  if (isInstalled()) return null;
  if (event) return 'prompt';
  return isIos() ? 'ios-steps' : null;
}

export async function promptInstall() {
  const event = promptEvent;
  if (!event) return;
  setPromptEvent(null); // each event can be used only once
  await event.prompt();
}
