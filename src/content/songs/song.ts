import type { Chart, Instrument } from '../../contracts';
import { buildChart, type Voice } from '../notation';

export function song(
  instrument: Instrument,
  name: string,
  title: string,
  origin: string,
  { bpm, difficulty, beatsPerBar = 4 }: { bpm: number; difficulty: Chart['difficulty']; beatsPerBar?: number },
  voices: Voice[],
): Chart {
  const id = `${instrument}-song-${name}`;
  return buildChart({ id, title, origin, instrument, kind: 'song', bpm, beatsPerBar, difficulty, voices });
}
