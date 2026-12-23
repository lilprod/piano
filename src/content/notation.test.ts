import { describe, expect, it } from 'vitest';
import { buildChart, pitchToMidi, type ChartSource } from './notation';

const piano: Omit<ChartSource, 'voices'> = {
  id: 'x',
  title: 'x',
  origin: 'Exercice original',
  instrument: 'piano',
  kind: 'exercise',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
};
const guitar = { ...piano, instrument: 'guitar' as const };

describe('notation', () => {
  it('convertit les hauteurs', () => {
    expect(['C4', 'A4', 'F#3', 'E2'].map(pitchToMidi)).toEqual([60, 69, 54, 40]);
    expect(() => pitchToMidi('H4')).toThrow();
  });

  it('place durées, silences et doigtés, et trie les deux mains', () => {
    const chart = buildChart({
      ...piano,
      voices: [
        { hand: 'right', fingers: { C4: 1 }, bars: 'C4:1.5 D4:0.5/2 r C4' },
        { hand: 'left', bars: 'C3:4/5' },
      ],
    });
    expect(chart.notes.map((n) => [n.id, n.midi, n.startBeat, n.durationBeats, n.hand, n.finger])).toEqual([
      ['x-n1', 48, 0, 4, 'left', 5],
      ['x-n2', 60, 0, 1.5, 'right', 1],
      ['x-n3', 62, 1.5, 0.5, 'right', 2],
      ['x-n4', 60, 3, 1, 'right', 1],
    ]);
  });

  it('choisit la position à la guitare et déplie les accords', () => {
    const chart = buildChart({ ...guitar, voices: [{ bars: 'B3 A3 B3@3 r | Em:4' }] });
    expect(chart.notes.slice(0, 3).map((n) => [n.string, n.fret, n.finger])).toEqual([
      [2, 0, 0],
      [3, 2, 2],
      [3, 4, 4],
    ]);
    const strum = chart.notes.slice(3);
    expect(strum.map((n) => n.midi)).toEqual([40, 47, 52, 55, 59, 64]);
    expect(strum.every((n) => n.chord === 'Em' && n.startBeat === 4)).toBe(true);
  });

  it('refuse une mesure incomplète, trop longue ou illisible', () => {
    const build = (bars: string) => () => buildChart({ ...piano, voices: [{ hand: 'right', bars }] });
    expect(build('C4 C4 C4')).toThrow('mesure 1');
    expect(build('C4:4 | C4:5')).toThrow('mesure 2');
    expect(build('C4: C4 C4 C4')).toThrow('illisible');
    expect(build('C4+E4=H:4')).toThrow('Accord inconnu');
  });
});
