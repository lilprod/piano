import type { Tuner, TunerReading } from '../contracts';
import type { Clock } from './microphone';
import { createListeners, createSession } from './session';
import type { TunerMessage } from './worklet';

/** Émet environ 23 lectures par seconde pendant une note, puis null au retour du silence. */
export function createTuner(clock: Clock): Tuner {
  const readings = createListeners<TunerReading | null>();
  let showing = false;

  function emit(reading: TunerReading | null) {
    showing = reading !== null;
    readings.emit(reading);
  }

  const session = createSession(clock, 'tuner', {
    onMessage: (message) => (message as TunerMessage).forEach(emit),
    onStopped() {
      if (showing) emit(null);
    },
  });

  return {
    start: session.start,
    stop: session.stop,
    subscribe: readings.add,
    onError: session.onError,
  };
}
