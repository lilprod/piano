// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { FakeContext } from './fakeContext';
import { createAudioOutput } from './output';
import { frequency, pluck, VOICE_PEAK } from './synth';

function setup() {
  const context = new FakeContext();
  const createContext = vi.fn(() => context.asAudioContext());
  return { context, createContext, audio: createAudioOutput({ createContext }) };
}

/** Les « portes » de relâchement : les gains reliés directement au gain général. */
function gates(context: FakeContext) {
  const master = context.nodes[0];
  return context.nodes.filter((node) => node.kind === 'gain' && node.outputs[0] === master);
}

describe('AudioOutput', () => {
  it('ne crée le contexte qu’au premier usage', () => {
    const { audio, createContext } = setup();
    audio.noteOff('piano', 60);
    audio.setVolume(0.5);
    audio.allNotesOff();
    expect(createContext).not.toHaveBeenCalled();
    expect(audio.context).toBeDefined();
    expect(createContext).toHaveBeenCalledTimes(1);
  });

  it('programme une note à l’instant demandé, et jamais dans le passé', () => {
    const { audio, context } = setup();
    audio.noteOn('piano', 60, 1, 12);
    audio.noteOn('guitar', 64, 1, 3);
    expect(context.started.map((node) => node.startedAt)).toEqual([12, 12, 10]);
  });

  it('étouffe la note au relâchement', () => {
    const { audio, context } = setup();
    audio.noteOn('piano', 60);
    context.currentTime = 11;
    audio.noteOff('piano', 60);
    expect(gates(context)[0].gain.events).toContainEqual(['target', 0, 11]);
    expect(context.started.every((node) => node.stoppedAt! < 12)).toBe(true);
  });

  it('annule une note programmée qui n’a pas commencé', () => {
    const { audio, context } = setup();
    audio.noteOn('guitar', 52, 1, 15);
    audio.noteOff('guitar', 52);
    expect(context.started[0].stoppedAt).toBe(15);
    expect(gates(context)[0].gain.events).toContainEqual(['set', 0, 0]);
  });

  it('ne confond pas les instruments au relâchement', () => {
    const { audio, context } = setup();
    audio.noteOn('piano', 60);
    audio.noteOff('guitar', 60);
    expect(gates(context)[0].gain.events).toEqual([]);
  });

  it('allNotesOff étouffe les notes tenues', () => {
    const { audio, context } = setup();
    audio.noteOn('piano', 60);
    audio.noteOn('piano', 64);
    context.currentTime = 10.5;
    audio.allNotesOff();
    for (const gate of gates(context)) {
      expect(gate.gain.events).toContainEqual(['target', 0, 10.5]);
    }
  });

  it('limite la polyphonie en étouffant les plus anciennes', () => {
    const { audio, context } = setup();
    for (let midi = 40; midi < 70; midi++) audio.noteOn('piano', midi);
    expect(gates(context).filter((gate) => gate.gain.events.length === 0)).toHaveLength(24);
  });

  it('chaque note s’éteint d’elle-même sans relâchement', () => {
    const { audio, context } = setup();
    audio.noteOn('piano', 40);
    audio.noteOn('guitar', 40);
    expect(context.started.every((node) => node.stoppedAt! <= 21)).toBe(true);
  });

  it('dix voix et un clic restent sous le maximum', () => {
    expect(10 * VOICE_PEAK + 0.1).toBeLessThanOrEqual(0.96);
  });

  it('le limiteur est neutre en dessous du seuil et ne dépasse jamais 1', () => {
    const { audio, context } = setup();
    expect(audio.context).toBeDefined();
    const curve = context.nodes.find((node) => node.kind === 'shaper')!.curve!;
    const half = (curve.length - 1) / 2;
    expect(curve[half + half / 2]).toBeCloseTo(0.5, 6);
    expect(Math.max(...curve)).toBeLessThanOrEqual(1);
  });

  it('borne le volume', () => {
    const { audio, context } = setup();
    audio.setVolume(3);
    expect(audio.context).toBeDefined();
    expect(context.nodes[0].gain.value).toBe(1);
    audio.setVolume(-1);
    expect(context.nodes[0].gain.events).toContainEqual(['target', 0, 10]);
  });

  it('reprend après une suspension : visibilité, geste ou nouvelle note', async () => {
    const { audio, context } = setup();
    await audio.unlock();
    expect(context.resumeCalls).toBe(1);

    context.state = 'suspended';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(context.resumeCalls).toBe(2);

    context.state = 'interrupted';
    document.dispatchEvent(new Event('pointerdown'));
    expect(context.resumeCalls).toBe(3);

    context.state = 'suspended';
    audio.noteOn('piano', 60);
    expect(context.resumeCalls).toBe(4);
  });

  it('ne tente pas de reprise avant le premier geste', () => {
    const { audio, context } = setup();
    audio.noteOn('piano', 60);
    expect(context.resumeCalls).toBe(0);
  });
});

describe('synthèse', () => {
  it('accorde le la à 440 Hz', () => {
    expect(frequency(69)).toBe(440);
    expect(frequency(57)).toBe(220);
  });

  it('la corde pincée est normalisée, décroît et finit à zéro', () => {
    const data = new Float32Array(16000);
    pluck(data, 72, 0.99, 8000);
    const max = (from: number, to: number) => Math.max(...data.slice(from, to).map(Math.abs));
    expect(max(0, data.length)).toBeCloseTo(1, 5);
    expect(max(12000, 16000)).toBeLessThan(max(0, 4000) / 2);
    expect(data[data.length - 1]).toBeCloseTo(0, 10);
  });
});
