import type { Chart } from '../contracts';

export const pianoChart: Chart = {
  id: 'piano-1-1-ex1',
  title: 'Le do central (factice)',
  origin: 'Exercice original',
  instrument: 'piano',
  kind: 'exercise',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
  notes: [0, 1, 2, 3].map((beat) => ({
    id: `p${beat}`,
    midi: 60,
    startBeat: beat,
    durationBeats: 1,
    hand: 'right',
    finger: 1,
  })),
};

export const guitarChart: Chart = {
  id: 'guitar-1-1-ex1',
  title: 'La corde 1 à vide (factice)',
  origin: 'Exercice original',
  instrument: 'guitar',
  kind: 'exercise',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
  notes: [0, 1, 2, 3].map((beat) => ({
    id: `g${beat}`,
    midi: 64,
    startBeat: beat,
    durationBeats: 1,
    finger: 0,
    string: 1,
    fret: 0,
  })),
};
