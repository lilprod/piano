import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioOutput, PlayerEvent, Recording } from '../contracts';
import { createRecorder } from './recorder';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup() {
  const context = { currentTime: 100 };
  const calls: string[] = [];
  const log = (type: string) => (instrument: string, midi: number) =>
    calls.push(`${type} ${instrument} ${midi}`);
  const audio = {
    context,
    noteOn: log('on'),
    noteOff: log('off'),
  } as unknown as AudioOutput;
  const run = (seconds: number) => {
    for (let ms = 0; ms < seconds * 1000; ms += 25) {
      context.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
  };
  return { context, calls, run, recorder: createRecorder(audio) };
}

const note = (type: 'on' | 'off', midi: number, time: number): PlayerEvent => ({
  type,
  midi,
  time,
  velocity: 0.8,
  source: 'midi',
  confidence: 1,
});

const recording = (events: PlayerEvent[]): Recording => ({
  id: 'r',
  instrument: 'guitar',
  createdAt: '',
  durationSeconds: 2,
  events,
});

describe('Recorder', () => {
  it('enregistre des temps relatifs et ferme les notes encore tenues', () => {
    const { recorder, context } = setup();
    recorder.push(note('on', 50, 99));
    recorder.start('piano');
    recorder.push(note('off', 48, 100.1));
    recorder.push(note('on', 60, 99.99));
    recorder.push(note('on', 64, 101));
    recorder.push(note('off', 60, 101.5));
    context.currentTime = 103;
    const result = recorder.stop();
    expect(result.instrument).toBe('piano');
    expect(result.durationSeconds).toBe(3);
    expect(result.id).toBeTruthy();
    expect(result.events.map((e) => [e.type, 'midi' in e && e.midi, e.time])).toEqual([
      ['on', 60, 0],
      ['on', 64, 1],
      ['off', 60, 1.5],
      ['off', 64, 3],
    ]);
  });

  it('réécoute puis appelle onEnd une fois à la fin', () => {
    const { recorder, calls, run } = setup();
    const onEnd = vi.fn();
    recorder.play(recording([note('on', 52, 0), note('off', 52, 1)]), onEnd);
    run(0.5);
    expect(calls).toEqual(['on guitar 52']);
    run(1);
    expect(calls).toEqual(['on guitar 52', 'off guitar 52']);
    expect(onEnd).not.toHaveBeenCalled();
    run(2);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('stopPlayback coupe les notes en cours, sans appeler onEnd', () => {
    const { recorder, calls, run } = setup();
    const onEnd = vi.fn();
    recorder.play(recording([note('on', 52, 0), note('off', 52, 1), note('on', 55, 1.5)]), onEnd);
    run(0.5);
    recorder.stopPlayback();
    run(5);
    expect(calls).toEqual(['on guitar 52', 'off guitar 52']);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('rejoue un accord entier', () => {
    const { recorder, calls, run } = setup();
    recorder.play(
      recording([{ type: 'chord', name: 'Em', time: 0, source: 'mic', confidence: 0.9 }]),
    );
    run(2.2);
    expect(calls.filter((call) => call.startsWith('on'))).toHaveLength(6);
    expect(calls.filter((call) => call.startsWith('off'))).toHaveLength(6);
  });
});
