import type { Chart, ChartNote } from '../contracts';

/** Accès rapide aux notes d'un morceau sur un intervalle de temps. */
export class Timeline {
  readonly notes: readonly ChartNote[];
  private readonly longest: number;

  constructor(chart: Chart | null) {
    this.notes = chart ? [...chart.notes].sort((a, b) => a.startBeat - b.startBeat) : [];
    this.longest = this.notes.reduce((max, note) => Math.max(max, note.durationBeats), 0);
  }

  /** Premier indice dont le début est au moins `beat`. */
  indexFrom(beat: number): number {
    let low = 0;
    let high = this.notes.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.notes[middle].startBeat < beat) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** Notes qui commencent avant `to` et se terminent après `from`. */
  forEachIn(from: number, to: number, visit: (note: ChartNote) => void): void {
    for (let i = this.indexFrom(from - this.longest); i < this.notes.length; i += 1) {
      const note = this.notes[i];
      if (note.startBeat >= to) break;
      if (note.startBeat + note.durationBeats > from) visit(note);
    }
  }
}
