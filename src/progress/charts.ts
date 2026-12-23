/** Exercices fabriqués : révision des notes ratées et défi du jour. */
import type { Chart, ChartNote, ContentCatalog, Instrument, RunResult } from '../contracts';

type NoteShape = Omit<ChartNote, 'id' | 'startBeat'>;

/** Une note seule, ou les notes d'un accord. */
export interface Miss {
  key: string;
  count: number;
  notes: NoteShape[];
}

export interface RunMisses {
  instrument: Instrument;
  items: Miss[];
}

/** « Récemment » : les dernières parties d'un instrument. */
export const RECENT_RUNS = 10;
const REVIEW_SIZE = 5;
const DAILY_NOTES = 8;

function shape(note: ChartNote): NoteShape {
  const copy: Partial<ChartNote> = { ...note };
  delete copy.id;
  delete copy.startBeat;
  return copy as NoteShape;
}

const noteKey = (n: NoteShape) => `${n.midi}:${n.string ?? ''}:${n.fret ?? ''}:${n.hand ?? ''}`;

export function missesOf(result: RunResult, chart: Chart): RunMisses {
  const missed = new Set(result.perNote.filter((r) => r.judgement === 'miss').map((r) => r.noteId));
  const items = new Map<string, Miss>();
  const seenChords = new Set<string>();
  for (const note of chart.notes) {
    if (!missed.has(note.id)) continue;
    let key = `note:${noteKey(note)}`;
    let notes = [note];
    if (note.chord) {
      const group = `${note.chord}@${note.startBeat}`;
      if (seenChords.has(group)) continue;
      seenChords.add(group);
      key = `chord:${note.chord}`;
      notes = chart.notes.filter((n) => n.chord === note.chord && n.startBeat === note.startBeat);
    }
    const item = items.get(key) ?? { key, count: 0, notes: notes.map(shape) };
    items.set(key, { ...item, count: item.count + 1 });
  }
  return { instrument: chart.instrument, items: [...items.values()] };
}

/** Ajoute une partie et oublie les parties trop anciennes de chaque instrument. */
export function addMisses(history: RunMisses[], run: RunMisses): RunMisses[] {
  const all = [...history, run];
  let excess = all.filter((r) => r.instrument === run.instrument).length - RECENT_RUNS;
  return all.filter((r) => r.instrument !== run.instrument || excess-- <= 0);
}

function exercise(id: string, title: string, instrument: Instrument, groups: NoteShape[][]): Chart {
  const notes: ChartNote[] = [];
  let beat = 0;
  groups.forEach((group, i) => {
    group.forEach((note, j) => notes.push({ ...note, id: `${id}-${i}-${j}`, startBeat: beat }));
    beat += Math.max(...group.map((n) => n.durationBeats));
  });
  return {
    id,
    title,
    origin: 'Exercice original',
    instrument,
    kind: 'exercise',
    bpm: 60,
    beatsPerBar: 4,
    difficulty: 1,
    notes,
  };
}

export function buildReview(history: RunMisses[], instrument: Instrument): Chart | null {
  const totals = new Map<string, Miss & { last: number }>();
  history
    .filter((run) => run.instrument === instrument)
    .forEach((run, last) => {
      for (const item of run.items) {
        const count = (totals.get(item.key)?.count ?? 0) + item.count;
        totals.set(item.key, { ...item, count, last });
      }
    });
  const worst = [...totals.values()]
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, REVIEW_SIZE);
  if (worst.length === 0) return null;
  const groups = worst.map((miss) =>
    miss.notes.map((n) => ({ ...n, durationBeats: miss.notes.length > 1 ? 2 : 1 })),
  );
  return exercise(`review-${instrument}`, 'Révision', instrument, [...groups, ...groups]);
}

/**
 * Ne dépend que du jour, de l'instrument et du contenu : identique toute la journée. Les notes
 * viennent du premier monde, pour rester jouable par un débutant.
 */
export function buildDaily(content: ContentCatalog, instrument: Instrument, day: string): Chart {
  const first = [...content.worlds(instrument)].sort((a, b) => a.order - b.order)[0];
  const pool = new Map<string, NoteShape>();
  for (const lessonId of first?.lessonIds ?? []) {
    for (const step of content.lesson(lessonId)?.steps ?? []) {
      if (step.kind !== 'practice' && step.kind !== 'challenge') continue;
      for (const note of content.chart(step.chartId)?.notes ?? []) {
        if (!note.chord) pool.set(noteKey(note), { ...shape(note), durationBeats: 1 });
      }
    }
  }
  if (pool.size === 0) {
    const fallback: NoteShape =
      instrument === 'piano'
        ? { midi: 60, durationBeats: 1, hand: 'right', finger: 1 }
        : { midi: 64, durationBeats: 1, string: 1, fret: 0, finger: 0 };
    pool.set(noteKey(fallback), fallback);
  }
  const choices = [...pool.keys()].sort().map((key) => pool.get(key)!);

  // Empreinte FNV-1a du jour, puis générateur congruentiel.
  let seed = 2166136261;
  for (const char of `${instrument}|${day}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const groups = Array.from({ length: DAILY_NOTES }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return [choices[(seed >>> 16) % choices.length]];
  });
  return exercise(`daily-${instrument}-${day}`, 'Défi du jour', instrument, groups);
}
