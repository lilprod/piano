import type { InputAdapter, NoteEvent, PlayerEvent } from '../contracts';
import { isMicrophoneSupported, listMicrophones, type Clock } from './microphone';
import { createListeners, createSession } from './session';
import type { NotesMessage } from './worklet';

export interface MicOptions {
  /** Latence à retrancher, en millisecondes (typiquement `calibrator.get('mic')`). */
  latencyMs?: () => number;
}

/** Écoute un vrai instrument et émet des notes seules. Les accords viendront en phase 2. */
export function createMicAdapter(clock: Clock, options: MicOptions = {}): InputAdapter {
  const events = createListeners<PlayerEvent>();
  let sounding: number | null = null;

  function emit(note: Omit<NoteEvent, 'source'>) {
    sounding = note.type === 'on' ? note.midi : null;
    const time = note.time - (options.latencyMs?.() ?? 0) / 1000;
    events.emit({ ...note, time, source: 'mic' });
  }

  const session = createSession(clock, 'notes', {
    // Le fil audio date déjà l'attaque sur l'horloge AudioContext, délai de détection compris.
    onMessage: (message) => (message as NotesMessage).forEach(emit),
    onStopped() {
      if (sounding === null) return;
      const time = clock.context.currentTime;
      emit({ type: 'off', midi: sounding, time, velocity: 0, confidence: 1 });
    },
  });

  return {
    source: 'mic',
    isSupported: isMicrophoneSupported,
    listDevices: listMicrophones,
    start: session.start,
    stop: session.stop,
    subscribe: events.add,
    onError: session.onError,
  };
}
