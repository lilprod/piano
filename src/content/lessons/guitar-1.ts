import { PULSE } from '../gestures';
import type { LessonUnit } from '../types';
import { strings, unit } from '../unit';
import { guitar11 } from './guitar-1-1';

export const guitar1: LessonUnit[] = [
  guitar11,
  unit({
    id: 'guitar-1-2',
    title: 'Trois cordes qui chantent',
    goal: 'Passe d’une corde à l’autre sans regarder longtemps.',
    newSkill: 'Les cordes 3 (sol) et 2 (si) à vide',
    explain: 'Au-dessus de la corde 1, la corde 2 donne un si et la corde 3 un sol.',
    highlight: [55, 59, 64],
    gestures: [
      {
        text: 'Accorde les cordes 2 et 3 avec l’accordeur.',
        illustration: 'guitar-accordage',
        checks: ['La corde 2 est juste', 'La corde 3 est juste'],
      },
    ],
    exercises: [
      { title: 'La petite cloche', voices: [strings('G3 B3 E4 r | E4 B3 G3 r | G3 B3 E4 r | E4 B3 G3 r')] },
      { title: 'Le carillon', voices: [strings('E4 B3 E4 r | E4 B3 G3 r | G3 G3 B3 B3 | E4 B3 E4 r')] },
    ],
    teaches: { positions: [{ string: 3, fret: 0 }, { string: 2, fret: 0 }] },
  }),
  unit({
    id: 'guitar-1-3',
    title: 'Les grosses cordes',
    goal: 'Découvre les trois cordes graves.',
    newSkill: 'Les cordes 4 (ré), 5 (la) et 6 (mi) à vide',
    explain: 'Les trois grosses cordes ont un son grave : ré, la et mi. La corde 6 est tout en haut.',
    highlight: [40, 45, 50],
    gestures: [
      {
        text: 'Accorde les cordes 4, 5 et 6 avec l’accordeur.',
        illustration: 'guitar-accordage',
        checks: ['Les six cordes sont justes'],
      },
    ],
    exercises: [
      { title: 'Le géant', voices: [strings('E2 r E2 r | A2 r A2 r | D3 r D3 r | A2 A2 E2 r')] },
      { title: 'Grand escalier', voices: [strings('E2 A2 D3 r | G3 B3 E4 r | E4 B3 G3 r | D3 A2 E2 r')] },
    ],
    teaches: { positions: [{ string: 4, fret: 0 }, { string: 5, fret: 0 }, { string: 6, fret: 0 }] },
  }),
  unit({
    id: 'guitar-1-4',
    title: 'Le rythme qui marche',
    goal: 'Joue en mesure, court puis long.',
    newSkill: 'La pulsation : noires et blanches',
    explain: 'La noire dure un battement, la blanche deux. Laisse sonner la blanche.',
    gestures: [PULSE],
    exercises: [
      { title: 'La marche', voices: [strings('G3 G3 B3:2 | B3 B3 E4:2 | E4 B3 G3 B3 | G3:2 r:2')] },
      { title: 'Le balancier', voices: [strings('E2:2 B3 B3 | A2:2 E4 E4 | D3 G3 B3 G3 | E2:2 r:2')] },
    ],
  }),
  unit({
    id: 'guitar-1-5',
    title: 'Concert : l’étude des six cordes',
    goal: 'Joue un vrai petit morceau avec les cordes à vide.',
    explain: 'C’est ton premier concert ! Laisse chaque corde sonner et garde la pulsation.',
    exercises: [
      {
        title: 'Étude des six cordes',
        voices: [
          strings('E2 G3 B3 G3 | A2 G3 B3 G3 | D3 G3 B3 G3 | E2 B3 E4:2 | E4 B3 G3 B3 | A2 G3 E4 B3 | D3 B3 G3 B3 | E2:2 E4:2'),
        ],
      },
    ],
  }),
];
