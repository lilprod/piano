import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InputError, PlayerEvent, TunerReading } from '../contracts';
import { createLatencyCalibrator, createMicAdapter, createTuner } from './index';

class FakeTrack extends EventTarget {
  readyState = 'live';
  label = 'Micro USB';
  stop = vi.fn(() => {
    this.readyState = 'ended';
  });
  unplug() {
    this.readyState = 'ended';
    this.dispatchEvent(new Event('ended'));
  }
}

class FakeNode {
  static last: FakeNode;
  port = { onmessage: null as ((event: { data: unknown }) => void) | null, postMessage: vi.fn() };
  onprocessorerror: (() => void) | null = null;
  connect = vi.fn();
  disconnect = vi.fn();
  constructor(
    readonly context: unknown,
    readonly name: string,
    readonly options: AudioWorkletNodeOptions,
  ) {
    FakeNode.last = this;
  }
  send(data: unknown) {
    this.port.onmessage?.({ data });
  }
}

const note = (type: 'on' | 'off', midi: number, time: number) => ({
  type,
  midi,
  time,
  velocity: 0.5,
  confidence: 0.9,
});

let track: FakeTrack;
let getUserMedia: ReturnType<typeof vi.fn>;
let addModule: ReturnType<typeof vi.fn>;
let clock: { context: AudioContext };

beforeEach(() => {
  track = new FakeTrack();
  getUserMedia = vi.fn(async () => ({
    getTracks: () => [track],
    getAudioTracks: () => [track],
  }));
  const enumerateDevices = async () => [
    { kind: 'audioinput', deviceId: 'usb', label: 'Interface USB' },
    { kind: 'videoinput', deviceId: 'cam', label: 'Caméra' },
    { kind: 'audioinput', deviceId: '', label: '' },
  ];
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia, enumerateDevices } });
  vi.stubGlobal('AudioWorkletNode', FakeNode);
  addModule = vi.fn(async () => {});
  clock = {
    context: {
      currentTime: 10,
      state: 'running',
      destination: {},
      audioWorklet: { addModule },
      createMediaStreamSource: () => ({ connect: vi.fn(), disconnect: vi.fn() }),
    } as unknown as AudioContext,
  };
});

afterEach(() => vi.unstubAllGlobals());

const failure = (name: string) => Object.assign(new Error('refus'), { name });

describe('adaptateur micro', () => {
  it('demande un son brut et l’entrée choisie', async () => {
    await createMicAdapter(clock).start('usb');
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        deviceId: { exact: 'usb' },
      },
    });
    expect(FakeNode.last.options.processorOptions).toEqual({ mode: 'notes' });
  });

  it('liste les entrées audio seulement, même sans nom', async () => {
    expect(await createMicAdapter(clock).listDevices()).toEqual([
      { id: 'usb', label: 'Interface USB' },
      { id: '', label: 'Micro 2' },
    ]);
  });

  it('transmet les notes en retranchant la latence du moment', async () => {
    let latency = 40;
    const mic = createMicAdapter(clock, { latencyMs: () => latency });
    const events: PlayerEvent[] = [];
    const unsubscribe = mic.subscribe((event) => events.push(event));
    await mic.start();
    FakeNode.last.send([note('on', 60, 5)]);
    latency = 100;
    FakeNode.last.send([note('off', 60, 6)]);
    expect(events).toEqual([
      { ...note('on', 60, 5), time: 4.96, source: 'mic' },
      { ...note('off', 60, 6), time: 5.9, source: 'mic' },
    ]);
    unsubscribe();
    FakeNode.last.send([note('on', 62, 7)]);
    expect(events).toHaveLength(2);
  });

  it('libère le micro à l’arrêt et relâche la note en cours', async () => {
    const mic = createMicAdapter(clock);
    const events: PlayerEvent[] = [];
    mic.subscribe((event) => events.push(event));
    await mic.start();
    FakeNode.last.send([note('on', 60, 5)]);
    mic.stop();
    mic.stop();
    expect(events.at(-1)).toMatchObject({ type: 'off', midi: 60, time: 10 });
    expect(events).toHaveLength(2);
    expect(track.stop).toHaveBeenCalled();
    expect(FakeNode.last.port.postMessage).toHaveBeenCalledWith('stop');
  });

  it.each([
    ['NotAllowedError', 'permission-denied'],
    ['SecurityError', 'permission-denied'],
    ['NotFoundError', 'no-device'],
    ['OverconstrainedError', 'no-device'],
    ['NotReadableError', 'unknown'],
  ])('rejette %s avec le code %s', async (name, code) => {
    getUserMedia.mockRejectedValue(failure(name));
    await expect(createMicAdapter(clock).start()).rejects.toMatchObject({ code });
  });

  it('rejette « unsupported » si le navigateur n’a pas de micro', async () => {
    vi.stubGlobal('navigator', {});
    const mic = createMicAdapter(clock);
    expect(mic.isSupported()).toBe(false);
    expect(await mic.listDevices()).toEqual([]);
    await expect(mic.start()).rejects.toEqual({ code: 'unsupported' });
  });

  it('signale une seule fois un micro débranché, puis accepte un nouveau départ', async () => {
    const mic = createMicAdapter(clock);
    const errors: InputError[] = [];
    mic.onError((error) => errors.push(error));
    await mic.start();
    track.unplug();
    track.unplug();
    expect(errors).toEqual([{ code: 'device-lost', detail: 'Micro USB' }]);
    track = new FakeTrack();
    await mic.start();
    expect(track.readyState).toBe('live');
  });

  it('rejette « device-lost » si le micro est débranché pendant le démarrage', async () => {
    addModule.mockImplementation(async () => track.unplug());
    const mic = createMicAdapter(clock);
    const onError = vi.fn();
    mic.onError(onError);
    await expect(mic.start()).rejects.toMatchObject({ code: 'device-lost' });
    expect(onError).not.toHaveBeenCalled();
  });

  it('libère le micro si l’analyse ne se charge pas, et réessaie ensuite', async () => {
    addModule.mockRejectedValueOnce(failure('AbortError'));
    const mic = createMicAdapter(clock);
    await expect(mic.start()).rejects.toMatchObject({ code: 'unknown' });
    expect(track.stop).toHaveBeenCalled();
    track = new FakeTrack();
    await mic.start();
    expect(addModule).toHaveBeenCalledTimes(2);
  });

  it('ferme le micro si l’arrêt survient pendant la demande d’autorisation', async () => {
    const mic = createMicAdapter(clock);
    const starting = mic.start();
    mic.stop();
    await starting;
    expect(track.stop).toHaveBeenCalled();
  });
});

describe('accordeur', () => {
  it('transmet les lectures, puis null à l’arrêt', async () => {
    const tuner = createTuner(clock);
    const readings: (TunerReading | null)[] = [];
    tuner.subscribe((reading) => readings.push(reading));
    await tuner.start();
    expect(FakeNode.last.options.processorOptions).toEqual({ mode: 'tuner' });
    const reading = { midi: 40, cents: -3, confidence: 0.9 };
    FakeNode.last.send([reading]);
    tuner.stop();
    expect(readings).toEqual([reading, null]);
  });

  it('signale les mêmes erreurs que le micro', async () => {
    getUserMedia.mockRejectedValueOnce(failure('NotAllowedError'));
    const tuner = createTuner(clock);
    await expect(tuner.start()).rejects.toMatchObject({ code: 'permission-denied' });
    const onError = vi.fn();
    tuner.onError(onError);
    await tuner.start();
    track.unplug();
    expect(onError).toHaveBeenCalledWith({ code: 'device-lost', detail: 'Micro USB' });
  });
});

describe('calibration', () => {
  it('garde une latence par source', () => {
    const calibrator = createLatencyCalibrator();
    calibrator.set('mic', 85);
    expect(calibrator.get('mic')).toBe(85);
    expect(calibrator.get('midi')).toBe(0);
    calibrator.set('mic', NaN);
    expect(calibrator.get('mic')).toBe(0);
  });

  it('refuse de mesurer avant la phase 2', async () => {
    await expect(createLatencyCalibrator().measure('mic')).rejects.toMatchObject({
      code: 'unsupported',
    });
  });
});
