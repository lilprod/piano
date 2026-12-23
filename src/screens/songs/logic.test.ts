import { describe, expect, it } from 'vitest';
import type { Chart } from '../../contracts';
import { chartChords } from '../play/chords';
import { barCount, earnsStars, loopBeats } from './logic';

const chart: Chart = {
  id: 'c',
  title: 'c',
  origin: 'Exercice original',
  instrument: 'guitar',
  kind: 'song',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
  notes: [
    { id: '1', midi: 40, startBeat: 0, durationBeats: 4, chord: 'Em' },
    { id: '2', midi: 47, startBeat: 0, durationBeats: 4, chord: 'Em' },
    { id: '3', midi: 45, startBeat: 4, durationBeats: 4, chord: 'Am' },
    { id: '4', midi: 40, startBeat: 8, durationBeats: 1, chord: 'Em' },
  ],
};

describe('entraînement', () => {
  it('compte les mesures, la dernière même incomplète', () => {
    expect(barCount(chart)).toBe(3);
  });
  it('traduit un passage en temps, même choisi à l’envers', () => {
    expect(loopBeats(4, 2, 3)).toEqual({ fromBeat: 4, toBeat: 12 });
    expect(loopBeats(3, 3, 1)).toEqual({ fromBeat: 0, toBeat: 9 });
  });
  it('ne donne des étoiles qu’en musique, à 100 % et sans boucle', () => {
    expect(earnsStars({ mode: 'flow', speed: 1 })).toBe(true);
    expect(earnsStars({ mode: 'wait', speed: 1 })).toBe(false);
    expect(earnsStars({ mode: 'flow', speed: 0.95 })).toBe(false);
    expect(earnsStars({ mode: 'flow', speed: 1, loop: { fromBeat: 0, toBeat: 4 } })).toBe(false);
  });
  it('donne un bouton par accord, avec les cordes de son premier emploi', () => {
    expect(chartChords(chart)).toEqual([
      { name: 'Em', midis: [40, 47] },
      { name: 'Am', midis: [45] },
    ]);
  });
});
