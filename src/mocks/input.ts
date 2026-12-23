import type {
  InputAdapter,
  InputSource,
  LatencyCalibrator,
  PlayerEvent,
  TouchAdapter,
  Tuner,
} from '../contracts';

/** Entrée factice : n'écoute aucun appareil et n'émet rien. */
export function createMockInput(source: InputSource): InputAdapter {
  return {
    source,
    isSupported: () => true,
    listDevices: async () => [{ id: 'mock', label: `Appareil factice (${source})` }],
    start: async () => {},
    stop: () => {},
    subscribe: () => () => {},
    onError: () => () => {},
  };
}

/** Émet les appuis à l'écran ; les temps sont approximatifs (pas d'horloge audio). */
export function createMockTouch(): TouchAdapter {
  const listeners = new Set<(event: PlayerEvent) => void>();
  const emit = (type: 'on' | 'off', midi: number, velocity: number) => {
    const event: PlayerEvent = {
      type,
      midi,
      velocity,
      time: performance.now() / 1000,
      source: 'touch',
      confidence: 1,
    };
    listeners.forEach((listener) => listener(event));
  };
  return {
    ...createMockInput('touch'),
    source: 'touch',
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    press: (midi, velocity = 0.8) => emit('on', midi, velocity),
    release: (midi) => emit('off', midi, 0),
  };
}

export function createMockTuner(): Tuner {
  const listeners = new Set<Parameters<Tuner['subscribe']>[0]>();
  return {
    start: async () => {
      listeners.forEach((listener) => listener({ midi: 64, cents: 0, confidence: 1 }));
    },
    stop: () => {
      listeners.forEach((listener) => listener(null));
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onError: () => () => {},
  };
}

export function createMockCalibrator(): LatencyCalibrator {
  const latencies = new Map<InputSource, number>();
  return {
    measure: async () => 0,
    cancel: () => {},
    get: (source) => latencies.get(source) ?? 0,
    set: (source, latencyMs) => {
      latencies.set(source, latencyMs);
    },
  };
}
