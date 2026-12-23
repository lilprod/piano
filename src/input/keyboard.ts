import type { InputAdapter } from '../contracts';
import { createNotes, watchFocusLoss, type Clock, type InputOptions } from './base';

/**
 * Touches physiques (`event.code`), donc identiques en AZERTY et en QWERTY. La rangée du milieu
 * donne les touches blanches, celle du dessus les noires. Valeur : demi-tons au-dessus du do.
 * Exporté pour que l'écran puisse afficher les repères.
 */
export const KEY_OFFSETS: Readonly<Record<string, number>> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
  Quote: 17,
};
/** Touches Z et X en QWERTY (W et X en AZERTY) : octave précédente et suivante. */
const OCTAVE_KEYS: Readonly<Record<string, number>> = { KeyZ: -12, KeyX: 12 };
const MIN_BASE = 36;
const MAX_BASE = 72;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return !!target.closest('input, textarea, select, [contenteditable]:not([contenteditable=false])');
}

export interface KeyboardOptions extends InputOptions {
  /** Note de la touche KeyA. */
  baseMidi?: number;
}

export function createKeyboardAdapter(clock: Clock, options: KeyboardOptions = {}): InputAdapter {
  const notes = createNotes('keyboard', clock, options);
  let base = options.baseMidi ?? 60;
  let detach: (() => void) | undefined;

  function keydown(event: KeyboardEvent) {
    // macOS n'envoie pas les « keyup » des touches relâchées pendant que Cmd est enfoncée.
    if (event.key === 'Meta') notes.releaseAll();
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTyping(event.target)) return;
    const shift = OCTAVE_KEYS[event.code];
    if (shift) {
      base = Math.min(MAX_BASE, Math.max(MIN_BASE, base + shift));
      return;
    }
    const offset = KEY_OFFSETS[event.code];
    if (offset === undefined) return;
    event.preventDefault();
    notes.press(event.code, base + offset, 0.8, event.timeStamp);
  }

  const keyup = (event: KeyboardEvent) => notes.release(event.code, event.timeStamp);

  function stop() {
    detach?.();
    detach = undefined;
    notes.releaseAll();
  }

  const isSupported = () => typeof window !== 'undefined';

  return {
    source: 'keyboard',
    isSupported,
    listDevices: async () =>
      isSupported() ? [{ id: 'keyboard', label: 'Clavier de l’ordinateur' }] : [],
    async start() {
      if (!isSupported()) throw { code: 'unsupported' };
      if (detach) return;
      window.addEventListener('keydown', keydown);
      window.addEventListener('keyup', keyup);
      const unwatch = watchFocusLoss(notes.releaseAll);
      detach = () => {
        window.removeEventListener('keydown', keydown);
        window.removeEventListener('keyup', keyup);
        unwatch();
      };
    },
    stop,
    subscribe: notes.subscribe,
    onError: notes.onError,
  };
}
