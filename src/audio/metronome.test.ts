import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioOutput } from '../contracts';
import { createMetronome } from './metronome';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup() {
  const context = { currentTime: 0 };
  const clicks: [boolean, number][] = [];
  const audio = {
    context,
    click: (accent: boolean, time: number) => clicks.push([accent, time]),
  } as unknown as AudioOutput;
  const metronome = createMetronome(audio);
  const beats: [number, number][] = [];
  metronome.onBeat((beat, time) => beats.push([beat, Math.round(time * 1000) / 1000]));
  /** Fait avancer ensemble l'horloge audio et les minuteurs. */
  const run = (seconds: number) => {
    for (let ms = 0; ms < seconds * 1000; ms += 25) {
      context.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
  };
  return { context, clicks, beats, metronome, run };
}

describe('Metronome', () => {
  it('programme à l’avance, sans dérive, avec l’accent sur le premier temps', () => {
    const { metronome, clicks, beats, run } = setup();
    metronome.start(120, 3);
    run(2);
    expect(beats).toEqual([
      [0, 0.05],
      [1, 0.55],
      [2, 1.05],
      [0, 1.55],
      [1, 2.05],
    ]);
    expect(clicks.map(([accent]) => accent)).toEqual([true, false, false, true, false]);
    expect(clicks.every(([, time], i) => Math.abs(time - (0.05 + i * 0.5)) < 1e-9)).toBe(true);
  });

  it('change de tempo à partir du temps suivant', () => {
    const { metronome, beats, run } = setup();
    metronome.start(60, 4);
    run(0.5);
    metronome.setTempo(120);
    run(2);
    expect(beats.map(([, time]) => time)).toEqual([0.05, 1.05, 1.55, 2.05, 2.55]);
  });

  it('s’arrête, et repart sur le premier temps', () => {
    const { metronome, beats, run } = setup();
    metronome.start(120, 4);
    run(0.6);
    metronome.stop();
    run(2);
    expect(beats).toHaveLength(2);
    metronome.start(120, 4);
    expect(beats.at(-1)![0]).toBe(0);
  });

  it('ne rattrape pas en rafale après un minuteur ralenti', () => {
    const { metronome, clicks, context } = setup();
    metronome.start(120, 4);
    context.currentTime = 10;
    vi.advanceTimersByTime(25);
    expect(clicks.length).toBeLessThanOrEqual(2);
  });

  it('ignore un tempo invalide', () => {
    const { metronome, beats, run } = setup();
    metronome.start(0, 4);
    run(1);
    expect(beats).toEqual([]);
  });
});
