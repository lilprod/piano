import { buildChart } from '../notation';
import type { LessonUnit } from '../types';

const base = {
  instrument: 'guitar',
  kind: 'exercise',
  origin: 'Exercice original',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
} as const;

const ex1 = buildChart({
  ...base,
  id: 'guitar-1-1-ex1',
  title: 'La petite corde',
  voices: [{ bars: 'E4 r E4 r | E4 r E4 E4' }],
});

const ex2 = buildChart({
  ...base,
  id: 'guitar-1-1-ex2',
  title: 'Le défi de la petite corde',
  voices: [{ bars: 'E4 r E4 r | E4 E4 r r | E4 r E4 r | E4 E4 r E4' }],
});

export const guitar11: LessonUnit = {
  lesson: {
    id: 'guitar-1-1',
    worldId: 'guitar-1',
    instrument: 'guitar',
    title: 'La première corde',
    goal: 'Tiens ta guitare, accorde-la et joue la corde 1.',
    newSkill: 'La corde 1 à vide (mi)',
    requires: [],
    steps: [
      {
        kind: 'explain',
        text: 'La corde 1 est la plus fine, tout en bas quand tu tiens la guitare. Jouée « à vide », sans appuyer sur le manche, elle donne un mi.',
        highlight: [64],
      },
      {
        kind: 'gesture',
        text: 'Assieds-toi au bord de la chaise. Pose le creux de la caisse sur ta cuisse, le manche légèrement relevé.',
        illustration: 'guitar-tenue',
        checks: ['Mon dos est droit', 'La guitare tient sans que je la serre', 'Mes épaules sont détendues'],
      },
      {
        kind: 'gesture',
        text: 'Accorde la corde 1 avec l’accordeur : tourne doucement sa mécanique jusqu’à ce que le mi soit juste.',
        illustration: 'guitar-accordage',
        checks: ['L’accordeur dit que ma corde 1 est juste'],
      },
      {
        kind: 'gesture',
        text: 'Avec le pouce ou un médiator, pousse la corde 1 vers le bas, puis laisse-la sonner.',
        illustration: 'guitar-gratter-corde-1',
        checks: ['Je touche une seule corde', 'Le son dure un moment'],
      },
      { kind: 'practice', chartId: ex1.id, mode: 'wait', speed: 1 },
      { kind: 'practice', chartId: ex1.id, mode: 'flow', speed: 0.7 },
      { kind: 'challenge', chartId: ex2.id, aid: 'full' },
    ],
    isConcert: false,
  },
  exercises: [ex1, ex2],
  teaches: { positions: [{ string: 1, fret: 0 }] },
};
