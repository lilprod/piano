/** Lecture musicale : hauteur sur la portée, figures de notes et de silences. */

const STEPS = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const SHARPS = [1, 3, 6, 8, 10];

/** Degré diatonique (do central = 28) ; les touches noires s'écrivent en dièse. */
export function staffStep(midi: number): { step: number; sharp: boolean } {
  const pitch = ((midi % 12) + 12) % 12;
  return { step: (Math.floor(midi / 12) - 1) * 7 + STEPS[pitch], sharp: SHARPS.includes(pitch) };
}

/** Degré de la ligne du bas : mi4 en clé de sol, sol2 en clé de fa. */
export const BOTTOM_STEP = { treble: 30, bass: 18 } as const;

export interface Figure {
  /** 4 ronde, 2 blanche, 1 noire, 0.5 croche, 0.25 double croche. */
  value: number;
  dotted: boolean;
}

const VALUES = [4, 2, 1, 0.5, 0.25];

export function figureFor(duration: number): Figure {
  const value = VALUES.find((v) => duration >= v - 1e-6) ?? 0.25;
  return { value, dotted: value < 4 && duration >= value * 1.5 - 1e-6 };
}

/** Silences d'une mesure, d'après les intervalles occupés par les notes. */
export function restsIn(
  measureStart: number,
  barBeats: number,
  notes: readonly { startBeat: number; durationBeats: number }[],
): { beat: number; value: number }[] {
  const end = measureStart + barBeats;
  const spans = notes
    .map((note) => [note.startBeat, note.startBeat + note.durationBeats])
    .filter(([from, to]) => to > measureStart && from < end)
    .sort((a, b) => a[0] - b[0]);
  // Mesure vide : la pause, centrée.
  if (spans.length === 0) return [{ beat: measureStart, value: 4 }];
  const rests: { beat: number; value: number }[] = [];
  let at = measureStart;
  for (const [from, to] of [...spans, [end, end]]) {
    let gap = Math.min(from, end) - at;
    while (gap >= 0.25 - 1e-6) {
      const value = VALUES.find((v) => gap >= v - 1e-6) ?? 0.25;
      rests.push({ beat: at, value });
      at += value;
      gap -= value;
    }
    at = Math.max(at, to);
  }
  return rests;
}
