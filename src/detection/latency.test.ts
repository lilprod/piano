import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioOutput, InputAdapter, InputError, NoteEvent } from '../contracts';
import { createLatencyCalibrator } from './index';
import { CLICK_INTERVAL, COUNTED_CLICKS, estimateLatency } from './latency';
import { createRandom, mix, noise, synthNote } from './testing/signals';
import { NoteTracker } from './note-tracker';
import { BLOCK } from './testing/run';

const clicks = Array.from({ length: COUNTED_CLICKS }, (_, i) => 5 + i * CLICK_INTERVAL);

/** Frappes en retard de `latency`, avec une irrégularité humaine d'écart-type `deviation`. */
function tapAlong(latency: number, deviation: number, seed = 1): number[] {
  const random = createRandom(seed);
  return clicks.map((click) => {
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += random();
    return click + latency + deviation * (sum - 6);
  });
}

describe('calcul de la latence', () => {
  it('retrouve la latence malgré l’irrégularité d’un élève', () => {
    for (const latency of [0.02, 0.12, 0.35]) {
      for (let seed = 1; seed <= 20; seed++) {
        const result = estimateLatency(clicks, tapAlong(latency, 0.02, seed));
        expect(result).toHaveProperty('latencyMs');
        const { latencyMs } = result as { latencyMs: number };
        expect(Math.abs(latencyMs - 1000 * latency)).toBeLessThan(25);
      }
    }
  });

  it('ignore deux frappes isolées très à côté, et un clic manqué', () => {
    const taps = tapAlong(0.1, 0);
    taps[2]! += 0.3;
    taps[6]! -= 0.25;
    taps.splice(8, 1);
    expect(estimateLatency(clicks, taps)).toEqual({ latencyMs: 100 });
  });

  it('refuse une mesure dispersée ou presque sans frappes', () => {
    const unstable = { failure: 'calibration-unstable' };
    // Le hasard aligne parfois dix frappes très irrégulières : on exige la grande majorité.
    const refused = Array.from({ length: 200 }, (_, seed) =>
      estimateLatency(clicks, tapAlong(0.15, 0.12, seed)),
    ).filter((result) => 'failure' in result);
    expect(refused.length).toBeGreaterThan(180);
    const random = createRandom(3);
    const anywhere = clicks.map((click) => click - 0.2 + CLICK_INTERVAL * random());
    expect(estimateLatency(clicks, anywhere)).toEqual(unstable);
    expect(estimateLatency(clicks, [])).toEqual({ failure: 'calibration-silent' });
    expect(estimateLatency(clicks, tapAlong(0.1, 0).slice(0, 5))).toEqual({
      failure: 'calibration-silent',
    });
  });

  it('ne donne jamais de latence négative à qui anticipe', () => {
    expect(estimateLatency(clicks, tapAlong(-0.03, 0))).toEqual({ latencyMs: 0 });
  });
});

describe('attaques entendues au micro', () => {
  const sampleRate = 48000;
  const length = 1.5 * sampleRate;

  function attacks(signal: Float32Array): number[] {
    const tracker = new NoteTracker(sampleRate);
    const times: number[] = [];
    for (let i = 0; i + BLOCK <= signal.length; i += BLOCK) {
      tracker.process(signal.subarray(i, i + BLOCK), i / sampleRate);
      times.push(...tracker.attacks);
    }
    return times;
  }

  it('date le clic de l’application, capté faiblement, comme une vraie note', () => {
    const at = 0.7031;
    // Même forme que `AudioOutput.click`.
    const click = new Float32Array(0.08 * sampleRate).map((_, i) => {
      const t = i / sampleRate;
      return (
        0.01 *
        Math.min(t / 0.001, Math.exp(-(t - 0.001) / 0.012)) *
        Math.sin(2 * Math.PI * 1175 * t)
      );
    });
    const note = synthNote({ sampleRate, midi: 60, timbre: 'piano', duration: 0.7 });
    for (const signal of [click, note]) {
      const heard = mix(sampleRate, 1.5, [
        { at, signal },
        { at: 0, signal: noise(length, 0.0005, 'pink', 2) },
      ]);
      const [first] = attacks(heard);
      expect(Math.abs(first! - at)).toBeLessThan(0.006);
    }
  });
});

describe('mesure', () => {
  let now = 0;
  let played: number[];
  let audio: AudioOutput;

  beforeEach(() => {
    vi.useFakeTimers();
    now = 100;
    played = [];
    audio = {
      context: {
        get currentTime() {
          return now;
        },
      },
      unlock: vi.fn(async () => {}),
      click: (_accent: boolean, time: number) => played.push(time),
    } as unknown as AudioOutput;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Fait avancer ensemble l'horloge audio et les minuteurs. */
  async function advance(seconds: number, each: () => void = () => {}) {
    for (let t = 0; t < seconds; t += 0.01) {
      now += 0.01;
      each();
      await vi.advanceTimersByTimeAsync(10);
    }
  }

  function fakeInput(correction: () => number) {
    let listener: ((event: NoteEvent) => void) | undefined;
    let fail: ((error: InputError) => void) | undefined;
    const input = {
      isSupported: () => true,
      start: vi.fn(async () => {}),
      stop: vi.fn(),
      subscribe: (added: typeof listener) => {
        listener = added;
        return () => (listener = undefined);
      },
      onError: (added: typeof fail) => {
        fail = added;
        return () => (fail = undefined);
      },
    } as unknown as InputAdapter;
    const tap = (time: number) =>
      listener?.({
        type: 'on',
        midi: 60,
        time: time - correction() / 1000,
        velocity: 1,
        source: 'midi',
        confidence: 1,
      });
    return { input, tap, unplug: () => fail?.({ code: 'device-lost' }) };
  }

  /** Lance une mesure pendant laquelle l'élève frappe `delay` secondes après chaque clic. */
  async function run(source: 'midi' | 'keyboard' | 'touch', delay: (i: number) => number) {
    const calibrator = createLatencyCalibrator({ audio, inputs: () => ({ [source]: fake.input }) });
    const fake = fakeInput(() => calibrator.get(source));
    calibrator.set(source, 40);
    const outcome = calibrator.measure(source, 'x').catch((error: unknown) => error);
    let tapped = 0;
    await advance(13, () => {
      while (tapped < played.length && played[tapped]! + delay(tapped) <= now) {
        fake.tap(played[tapped]! + delay(tapped));
        tapped++;
      }
    });
    return { result: await outcome, fake, calibrator };
  }

  it.each(['midi', 'keyboard', 'touch'] as const)(
    'mesure %s sans se laisser fausser par la latence déjà réglée',
    async (source) => {
      const { result, fake, calibrator } = await run(source, () => 0.13);
      expect(result).toBe(130);
      expect(audio.unlock).toHaveBeenCalled();
      expect(fake.input.start).toHaveBeenCalledWith('x');
      // L'écran tactile doit rester actif pour la suite.
      expect(fake.input.stop).toHaveBeenCalledTimes(source === 'touch' ? 0 : 1);
      // C'est l'application qui décide d'adopter la mesure.
      expect(calibrator.get(source)).toBe(40);
    },
  );

  it('rejette une mesure trop dispersée', async () => {
    const { result } = await run('midi', (i) => (i % 2 ? 0.05 : 0.25));
    expect(result).toEqual({ code: 'unknown', detail: 'calibration-unstable' });
  });

  it('rejette si l’appareil est débranché, et se tait', async () => {
    const fake = fakeInput(() => 0);
    const calibrator = createLatencyCalibrator({ audio, inputs: () => ({ midi: fake.input }) });
    const outcome = calibrator.measure('midi').catch((error: unknown) => error);
    await advance(2);
    fake.unplug();
    expect(await outcome).toEqual({ code: 'device-lost' });
    const before = played.length;
    await advance(3);
    expect(played).toHaveLength(before);
    expect(fake.input.stop).toHaveBeenCalled();
  });

  it('annule la mesure en cours, à la demande ou quand une autre commence', async () => {
    const fake = fakeInput(() => 0);
    const calibrator = createLatencyCalibrator({ audio, inputs: () => ({ midi: fake.input }) });
    const cancelled = { code: 'unknown', detail: 'calibration-cancelled' };
    const first = calibrator.measure('midi').catch((error: unknown) => error);
    await advance(1);
    const second = calibrator.measure('midi').catch((error: unknown) => error);
    expect(await first).toEqual(cancelled);
    await advance(1);
    calibrator.cancel();
    expect(await second).toEqual(cancelled);
  });

  it('rejette « unsupported » sans son ni entrée utilisable', async () => {
    const unsupported = { code: 'unsupported' };
    await expect(createLatencyCalibrator().measure('midi')).rejects.toEqual(unsupported);
    const calibrator = createLatencyCalibrator({ audio, inputs: () => ({}) });
    await expect(calibrator.measure('midi')).rejects.toEqual(unsupported);
    // Environnement node : pas de micro.
    await expect(calibrator.measure('mic')).rejects.toEqual(unsupported);
  });

  it('garde une latence par source', () => {
    const calibrator = createLatencyCalibrator();
    calibrator.set('mic', 85);
    expect(calibrator.get('mic')).toBe(85);
    expect(calibrator.get('midi')).toBe(0);
    calibrator.set('mic', NaN);
    expect(calibrator.get('mic')).toBe(0);
  });
});
