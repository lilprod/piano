import { buildChart } from '../notation';
import type { LessonUnit } from '../types';

const base = {
  instrument: 'piano',
  kind: 'exercise',
  origin: 'Exercice original',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
} as const;

const ex1 = buildChart({
  ...base,
  id: 'piano-1-1-ex1',
  title: 'Toc toc, le do',
  voices: [{ hand: 'right', fingers: { C4: 1 }, bars: 'C4 r C4 r | C4 r C4 C4' }],
});

const ex2 = buildChart({
  ...base,
  id: 'piano-1-1-ex2',
  title: 'Le défi du do',
  voices: [{ hand: 'right', fingers: { C4: 1 }, bars: 'C4 r C4 r | C4 C4 r r | C4 r C4 r | C4 C4 r C4' }],
});

export const piano11: LessonUnit = {
  lesson: {
    id: 'piano-1-1',
    worldId: 'piano-1',
    instrument: 'piano',
    title: 'Le do central',
    goal: 'Trouve le do central et joue-le avec ton pouce.',
    newSkill: 'Le do central, avec le pouce',
    requires: [],
    steps: [
      {
        kind: 'explain',
        text: 'Les touches noires vont par 2 et par 3. Le do est la touche blanche juste à gauche d’un groupe de 2. Le do central est celui du milieu du clavier.',
        highlight: [60],
      },
      {
        kind: 'gesture',
        text: 'Assieds-toi en face du milieu du clavier. Pose le côté de ton pouce droit sur le do central, la main arrondie comme si tu tenais une balle.',
        illustration: 'piano-pouce-do',
        checks: ['Mes épaules sont détendues', 'Mon pouce droit est sur le do central', 'Mes doigts sont arrondis'],
      },
      { kind: 'practice', chartId: ex1.id, mode: 'wait', speed: 1 },
      { kind: 'practice', chartId: ex1.id, mode: 'flow', speed: 0.7 },
      { kind: 'challenge', chartId: ex2.id, aid: 'full' },
    ],
    isConcert: false,
  },
  exercises: [ex1, ex2],
  teaches: { midi: [60] },
};
