import { describe, expect, it } from 'vitest';
import { createContentCatalog } from '../../content';
import { chartChords } from '../play/chords';
import {
  answerChoices,
  CHORD_COUNT,
  chordChart,
  earChart,
  earResult,
  FLASH_CHORDS,
  NOTE_QUESTIONS,
  notePool,
  RHYTHM_BARS,
  rhythmChart,
  sameNote,
} from './logic';

/** Suite reproductible à la place de Math.random. */
function seeded(seed = 1) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

const content = createContentCatalog();
const shapes = FLASH_CHORDS.flatMap((name) => content.chordShape(name) ?? []);

describe('Trouve la note', () => {
  it('pose des questions tirées du réservoir, sans répétition immédiate', () => {
    for (const instrument of ['piano', 'guitar'] as const) {
      const midis = earChart(instrument, seeded()).notes.map((note) => note.midi);
      expect(midis).toHaveLength(NOTE_QUESTIONS);
      midis.forEach((midi, i) => {
        expect(notePool(instrument)).toContain(midi);
        expect(midi).not.toBe(midis[i - 1]);
      });
    }
  });
  it('propose une réponse par nom de note, octave ignorée', () => {
    expect(answerChoices('guitar')).toHaveLength(5);
    expect(sameNote(40, 64)).toBe(true);
    expect(sameNote(60, 62)).toBe(false);
  });
  it('ne compte que les notes trouvées du premier coup', () => {
    const chart = earChart('piano', seeded());
    const result = earResult(chart, [true, true, false, true, true, true, true, true], 'virtual');
    expect(result.accuracy).toBeCloseTo(7 / 8);
    expect(result.stars).toBe(2);
    expect(result.maxCombo).toBe(5);
    expect(result.perNote[2]).toEqual({ noteId: 'ear-2', judgement: 'miss', offsetMs: null });
  });
});

describe('Rythme express', () => {
  it('tient dans ses mesures, sur une seule note, triée', () => {
    for (let seed = 1; seed < 30; seed += 1) {
      const chart = rhythmChart('guitar', seeded(seed));
      expect(new Set(chart.notes.map((note) => note.midi))).toEqual(new Set([64]));
      chart.notes.forEach((note, i) => {
        expect(note.startBeat + note.durationBeats).toBeLessThanOrEqual(RHYTHM_BARS * 4);
        if (i > 0) expect(note.startBeat).toBeGreaterThan(chart.notes[i - 1]!.startBeat);
      });
    }
  });
});

describe('Accord éclair', () => {
  it('enchaîne des accords différents, avec leurs cordes', () => {
    const chart = chordChart(shapes, seeded());
    const starts = [...new Set(chart.notes.map((note) => note.startBeat))];
    expect(starts).toHaveLength(CHORD_COUNT);
    const names = starts.map((beat) => chart.notes.find((note) => note.startBeat === beat)!.chord);
    names.forEach((name, i) => expect(name).not.toBe(names[i - 1]));
    const em = chartChords(chart).find((chord) => chord.name === 'Em');
    if (em) expect(em.midis).toEqual([40, 47, 52, 55, 59, 64]);
  });
  it('donne un morceau vide sans accords connus', () => {
    expect(chordChart([], seeded()).notes).toEqual([]);
  });
});
