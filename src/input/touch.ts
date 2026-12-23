import type { TouchAdapter } from '../contracts';
import { createNotes, watchFocusLoss, type Clock, type InputOptions } from './base';

/**
 * Relais du clavier ou du manche dessinés à l'écran. Actif dès sa création : `stop` le coupe,
 * `start` le réactive. Chaque `press` (un par doigt) attend un `release`.
 */
export function createTouchAdapter(clock: Clock, options: InputOptions = {}): TouchAdapter {
  const notes = createNotes('touch', clock, options);
  let active = true;
  let count = 0;
  const fingers: { key: string; midi: number }[] = [];

  function releaseAll() {
    fingers.length = 0;
    notes.releaseAll();
  }
  let unwatch = watchFocusLoss(releaseAll);

  return {
    source: 'touch',
    isSupported: () => true,
    listDevices: async () => [{ id: 'touch', label: 'Écran' }],
    async start() {
      if (active) return;
      active = true;
      unwatch = watchFocusLoss(releaseAll);
    },
    stop() {
      releaseAll();
      active = false;
      unwatch();
    },
    subscribe: notes.subscribe,
    onError: notes.onError,
    press(midi, velocity = 0.8) {
      if (!active) return;
      const key = `finger-${++count}`;
      fingers.push({ key, midi });
      notes.press(key, midi, velocity);
    },
    release(midi) {
      const index = fingers.findIndex((finger) => finger.midi === midi);
      if (index >= 0) notes.release(fingers.splice(index, 1)[0].key);
    },
  };
}
