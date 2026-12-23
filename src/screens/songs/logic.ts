import type { Chart, RunOptions } from '../../contracts';

export function barCount(chart: Chart): number {
  const end = chart.notes.reduce((max, note) => Math.max(max, note.startBeat + note.durationBeats), 0);
  return Math.max(1, Math.ceil(end / chart.beatsPerBar));
}

/** Mesures comptées à partir de 1, bornes incluses, remises dans l'ordre. */
export function loopBeats(beatsPerBar: number, fromBar: number, toBar: number) {
  const first = Math.min(fromBar, toBar);
  const last = Math.max(fromBar, toBar);
  return { fromBeat: (first - 1) * beatsPerBar, toBeat: last * beatsPerBar };
}

/** Étoiles d'un morceau : en musique, à vitesse normale et d'un bout à l'autre. */
export function earnsStars(options: Pick<RunOptions, 'mode' | 'speed' | 'loop'>): boolean {
  return options.mode === 'flow' && options.speed === 1 && !options.loop;
}
