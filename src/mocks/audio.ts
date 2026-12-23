import type { AudioOutput, Instrument, Metronome, PlayerEvent, Recorder, Recording } from '../contracts';

/** Sortie muette. Le contexte n'est créé que si on le lit. */
export function createMockAudio(): AudioOutput {
  let context: AudioContext | undefined;
  return {
    get context() {
      context ??= new AudioContext();
      return context;
    },
    unlock: async () => {},
    noteOn: () => {},
    noteOff: () => {},
    click: () => {},
    setVolume: () => {},
  };
}

export function createMockMetronome(): Metronome {
  return { start: () => {}, setTempo: () => {}, stop: () => {}, onBeat: () => () => {} };
}

export function createMockRecorder(): Recorder {
  let instrument: Instrument = 'piano';
  let events: PlayerEvent[] = [];
  let count = 0;
  return {
    start: (next) => {
      instrument = next;
      events = [];
    },
    push: (event) => {
      events.push(event);
    },
    stop: (): Recording => ({
      id: `mock-recording-${++count}`,
      instrument,
      createdAt: new Date().toISOString(),
      durationSeconds: 0,
      events,
    }),
    play: (_recording, onEnd) => onEnd?.(),
    stopPlayback: () => {},
  };
}
