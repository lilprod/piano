/** Logique des mini-jeux, sans écran : morceaux tirés au sort et réponses à l'oreille. */
import type {
  Chart,
  ChartNote,
  ChordName,
  ChordShape,
  GuitarString,
  Instrument,
  NoteResult,
  PlayContext,
  RunResult,
} from '../../contracts';
import { starsFor, WEIGHTS } from '../../engine';

/** Renvoie un nombre de [0, 1[, comme Math.random. */
export type Random = () => number;

/** Corde à vide, de la 1 (mi aigu) à la 6 (mi grave). */
const OPEN_MIDI = [64, 59, 55, 50, 45, 40] as const;
const PIANO_POOL = [60, 62, 64, 65, 67, 69, 71];

export const NOTE_QUESTIONS = 8;
export const CHORD_COUNT = 8;
export const RHYTHM_BARS = 4;

/** Tire un élément différent du précédent quand c'est possible. */
function pick<T>(items: readonly T[], random: Random, previous?: T): T {
  const others = items.filter((item) => item !== previous);
  const from = others.length > 0 ? others : items;
  return from[Math.floor(random() * from.length)]!;
}

const base = (instrument: Instrument, id: string, title: string) => ({
  id,
  title,
  origin: 'Exercice original',
  instrument,
  kind: 'exercise' as const,
  difficulty: 1 as const,
});

/** Notes proposées à l'oreille : les touches blanches d'une octave, ou les cordes à vide. */
export function notePool(instrument: Instrument): number[] {
  return instrument === 'piano' ? PIANO_POOL : [...OPEN_MIDI].reverse();
}

/** Une réponse par nom de note : les deux mi de la guitare n'en font qu'une. */
export function answerChoices(instrument: Instrument): number[] {
  const seen = new Map(notePool(instrument).map((midi) => [midi % 12, midi]));
  return [...seen.values()].sort((a, b) => (a % 12) - (b % 12));
}

/** L'octave ne compte pas : c'est le nom de la note qu'on cherche. */
export const sameNote = (a: number, b: number) => (((a - b) % 12) + 12) % 12 === 0;

function noteAt(instrument: Instrument, midi: number, id: string, startBeat: number): ChartNote {
  const note: ChartNote = { id, midi, startBeat, durationBeats: 1 };
  if (instrument === 'piano') return note;
  return { ...note, string: (OPEN_MIDI.indexOf(midi as 64) + 1) as GuitarString, fret: 0, finger: 0 };
}

export function earChart(instrument: Instrument, random: Random): Chart {
  const pool = notePool(instrument);
  let previous: number | undefined;
  const notes = Array.from({ length: NOTE_QUESTIONS }, (_, i) => {
    previous = pick(pool, random, previous);
    return noteAt(instrument, previous, `ear-${i}`, i);
  });
  return { ...base(instrument, `ear-${instrument}`, 'Trouve la note'), bpm: 60, beatsPerBar: 4, notes };
}

/** Trouvée du premier coup : parfaite ; sinon la note reste à retravailler (et va en révision). */
export function earResult(chart: Chart, firstTry: readonly boolean[], context: PlayContext): RunResult {
  let combo = 0;
  let maxCombo = 0;
  const perNote: NoteResult[] = chart.notes.map((note, i) => {
    const hit = firstTry[i] === true;
    combo = hit ? combo + 1 : 0;
    maxCombo = Math.max(maxCombo, combo);
    return { noteId: note.id, judgement: hit ? 'perfect' : 'miss', offsetMs: hit ? 0 : null };
  });
  const accuracy = perNote.reduce((sum, note) => sum + WEIGHTS[note.judgement], 0) / (perNote.length || 1);
  return {
    chartId: chart.id,
    instrument: chart.instrument,
    context,
    mode: 'wait',
    aid: 'memory',
    speed: 1,
    accuracy,
    stars: starsFor(accuracy),
    maxCombo,
    perNote,
  };
}

/** Cellules de quatre temps : début et durée de chaque frappe. */
const RHYTHMS: [number, number][][] = [
  [[0, 1], [1, 1], [2, 1], [3, 1]],
  [[0, 2], [2, 1], [3, 1]],
  [[0, 1], [1, 1], [2, 2]],
  [[0, 1], [2, 1]],
  [[0, 1], [1, 0.5], [1.5, 0.5], [2, 1], [3, 1]],
  [[0, 1], [1, 1], [2, 0.5], [2.5, 0.5], [3, 1]],
];

export function rhythmChart(instrument: Instrument, random: Random): Chart {
  const midi = instrument === 'piano' ? 60 : 64;
  let previous: [number, number][] | undefined;
  const notes: ChartNote[] = [];
  for (let bar = 0; bar < RHYTHM_BARS; bar += 1) {
    previous = pick(RHYTHMS, random, previous);
    for (const [beat, durationBeats] of previous) {
      notes.push({ ...noteAt(instrument, midi, `rhythm-${notes.length}`, bar * 4 + beat), durationBeats });
    }
  }
  return { ...base(instrument, `rhythm-${instrument}`, 'Rythme express'), bpm: 80, beatsPerBar: 4, notes };
}

/** Un accord par mesure, jamais deux fois le même de suite. */
export function chordChart(shapes: readonly ChordShape[], random: Random): Chart {
  const notes: ChartNote[] = [];
  let previous: ChordShape | undefined;
  for (let i = 0; i < CHORD_COUNT && shapes.length > 0; i += 1) {
    previous = pick(shapes, random, previous);
    const { name, frets, fingers } = previous;
    frets.forEach((fret, index) => {
      if (fret === null) return;
      const string = (6 - index) as GuitarString;
      notes.push({
        id: `chord-${i}-${string}`,
        midi: OPEN_MIDI[string - 1]! + fret,
        startBeat: i * 4,
        durationBeats: 4,
        string,
        fret,
        finger: fingers[index] ?? 0,
        chord: name,
      });
    });
  }
  return { ...base('guitar', 'chord-flash', 'Accord éclair'), bpm: 80, beatsPerBar: 4, notes };
}

export const FLASH_CHORDS: ChordName[] = ['Em', 'Am', 'C', 'G', 'D'];
