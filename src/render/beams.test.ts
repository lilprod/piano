/** Partition fixe : les croches d'un même temps sont reliées. */
import { describe, expect, it } from 'vitest';
import type { Chart, ChartNote } from '../contracts';
import { createRenderer } from './index';
import { createTestCanvas } from './testCanvas';

type Spec = [startBeat: number, duration: number, midi?: number];

function draw(specs: Spec[]) {
  const notes: ChartNote[] = specs.map(([startBeat, durationBeats, midi = 67], i) => ({
    id: `n${i}`,
    midi,
    startBeat,
    durationBeats,
    hand: 'right',
  }));
  const chart: Chart = {
    id: 'b',
    title: 'Test',
    origin: 'Exercice original',
    instrument: 'piano',
    kind: 'exercise',
    bpm: 60,
    beatsPerBar: 4,
    difficulty: 1,
    notes,
  };
  const target = createTestCanvas();
  const renderer = createRenderer('piano');
  renderer.mount(target.canvas, chart);
  renderer.resize(708, 600, 1);
  target.reset();
  renderer.draw({ status: 'idle', beat: 0, combo: 0, accuracy: 0, results: new Map() }, 'score', new Set());
  /** Barres : les quadrilatères pleins à bords verticaux de même abscisse. */
  const beams: { from: number; to: number; y: number; end: number }[] = [];
  target.log.forEach((_, i) => {
    const path = target.log.slice(i, i + 6);
    if (path.map((c) => c.name).join() !== 'moveTo,lineTo,lineTo,lineTo,closePath,fill') return;
    const [a, b, c, d] = path.map((entry) => entry.args);
    if (b[0] === c[0] && a[0] === d[0]) beams.push({ from: a[0], to: b[0], y: a[1], end: b[1] });
  });
  // Seuls les crochets et le quart de soupir sont des courbes quadratiques.
  const curves = target.calls.filter((name) => name === 'quadraticCurveTo').length;
  return { beams, curves, log: target.log };
}

/** Complète avec des noires pour éviter les quarts de soupir. */
const fill = (specs: Spec[], from: number): Spec[] => [
  ...specs,
  ...Array.from({ length: 4 - from }, (_, i): Spec => [from + i, 1]),
];

describe('barres de croches', () => {
  it('relie les deux croches d’un temps et supprime leurs crochets', () => {
    const { beams, curves } = draw(fill([[0, 0.5], [0.5, 0.5]], 1));
    expect(beams).toHaveLength(1);
    expect(curves).toBe(0);
  });

  it('ne relie pas des croches de temps différents', () => {
    const { beams } = draw(fill([[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 0.5]], 2));
    expect(beams).toHaveLength(2);
    expect(beams[0].to).toBeLessThan(beams[1].from);
  });

  it('laisse son crochet à une croche seule dans son temps', () => {
    const { beams, curves } = draw(fill([[0, 1.5], [1.5, 0.5]], 2));
    expect(beams).toHaveLength(0);
    expect(curves).toBe(1);
  });

  it('double la barre des doubles croches', () => {
    const { beams } = draw(fill([[0, 0.25], [0.25, 0.25], [0.5, 0.25], [0.75, 0.25]], 1));
    expect(beams).toHaveLength(4);
    expect(beams.slice(1).map((beam) => beam.from)).toEqual([...beams.slice(1).map((beam) => beam.from)].sort((a, b) => a - b));
  });

  it('croche pointée et double : une barre entière et un bout tourné vers la croche', () => {
    const { beams } = draw(fill([[0, 0.75], [0.75, 0.25]], 1));
    expect(beams).toHaveLength(2);
    expect(beams[1].to).toBeCloseTo(beams[0].to, 6);
    expect(beams[1].from).toBeGreaterThan(beams[0].from);
  });

  it.each([
    ['montantes', 64, 77],
    ['descendantes', 84, 72],
  ])('garde des hampes entières et une pente douce, notes %s', (_, first, last) => {
    const { beams, log } = draw(fill([[0, 0.5, first], [0.5, 0.5, last]], 1));
    const [beam] = beams;
    const space = 12;
    expect(Math.abs(beam.end - beam.y)).toBeLessThanOrEqual(space + 1e-6);
    // Chaque hampe (segment vertical) va de la note à la barre, sur au moins 2,5 interlignes.
    const heads = log.filter((call) => call.name === 'ellipse').map((call) => call.args[1]);
    const stems = log.filter(
      (call, i) => call.name === 'lineTo' && log[i - 1].name === 'moveTo' && log[i - 1].args[0] === call.args[0],
    );
    for (const [x, y] of [
      [beam.from, beam.y],
      [beam.to, beam.end],
    ]) {
      const stem = stems.find((call) => Math.abs(call.args[0] - x) < 1e-6 && Math.abs(call.args[1] - y) < 1e-6);
      expect(stem).toBeDefined();
    }
    expect(Math.abs(heads[0] - beam.y)).toBeGreaterThanOrEqual(2.5 * space);
    expect(Math.abs(heads[1] - beam.end)).toBeGreaterThanOrEqual(2.5 * space);
  });
});
