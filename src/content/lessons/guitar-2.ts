import { FINGER_BREAK } from '../gestures';
import { JOIE_THEME } from '../melodies';
import { ORIGINS } from '../origins';
import type { LessonUnit } from '../types';
import { strings, unit } from '../unit';

export const guitar2: LessonUnit[] = [
  unit({
    id: 'guitar-2-1',
    title: 'Le premier doigt posé',
    goal: 'Appuie sur le manche pour changer de note.',
    newSkill: 'Corde 2, cases 1 (do) et 3 (ré)',
    explain: 'Appuyer sur une case raccourcit la corde : le son monte. Case 1 avec l’index, case 3 avec l’annulaire.',
    highlight: [59, 60, 62],
    gestures: [
      {
        text: 'Appuie avec le bout du doigt, juste derrière la barrette, le pouce derrière le manche.',
        illustration: 'guitar-appuyer-case',
        checks: ['Le son est clair, sans grésillement', 'Mon doigt ne touche pas les autres cordes'],
      },
      FINGER_BREAK,
    ],
    exercises: [
      { title: 'Deux nouvelles voisines', voices: [strings('B3 C4 D4:2 | D4 C4 B3:2 | B3 C4 D4 C4 | B3:2 r:2')] },
      { title: 'La balançoire', voices: [strings('D4 D4 C4:2 | C4 C4 B3:2 | B3 D4 C4 D4 | B3:2 r:2')] },
    ],
    teaches: { positions: [{ string: 2, fret: 1 }, { string: 2, fret: 3 }] },
  }),
  unit({
    id: 'guitar-2-2',
    title: 'Sur la petite corde',
    goal: 'Joue trois notes sur la corde 1.',
    newSkill: 'Corde 1, cases 1 (fa) et 3 (sol)',
    explain: 'Sur la corde 1 : à vide tu as le mi, case 1 le fa, case 3 le sol. Mêmes doigts que sur la corde 2.',
    highlight: [64, 65, 67],
    gestures: [
      {
        text: 'Garde l’index près de la case 1 et l’annulaire près de la case 3, prêts à se poser.',
        illustration: 'guitar-appuyer-case',
        checks: ['Mes doigts restent près des cordes'],
      },
    ],
    exercises: [
      { title: 'Le petit train', voices: [strings('E4 F4 G4:2 | G4 F4 E4:2 | E4 E4 F4 F4 | G4:2 E4:2')] },
      { title: 'D’une corde à l’autre', voices: [strings('B3 C4 D4 E4 | F4 G4 F4 E4 | D4 E4 F4 D4 | E4 D4 C4:2')] },
    ],
    teaches: { positions: [{ string: 1, fret: 1 }, { string: 1, fret: 3 }] },
  }),
  unit({
    id: 'guitar-2-3',
    title: 'Le doigt du milieu',
    goal: 'Complète la gamme avec la corde 3.',
    newSkill: 'Corde 3, case 2 (la)',
    explain: 'Sur la corde 3 : à vide le sol, case 2 le la. C’est ton majeur, le doigt 2.',
    highlight: [55, 57],
    gestures: [
      {
        text: 'Pose le majeur à la case 2 de la corde 3, bien droit sur sa pointe.',
        illustration: 'guitar-appuyer-case',
        checks: ['Le la sonne clair'],
      },
      FINGER_BREAK,
    ],
    exercises: [
      { title: 'La montée', voices: [strings('G3 A3 B3 C4 | D4:2 D4:2 | C4 B3 A3 B3 | G3:2 r:2')] },
      { title: 'La ronde', voices: [strings('G3 B3 A3 C4 | B3 D4 C4:2 | E4 D4 C4 B3 | A3 A3 G3:2')] },
    ],
    teaches: { positions: [{ string: 3, fret: 2 }] },
  }),
  unit({
    id: 'guitar-2-4',
    title: 'Long, court',
    goal: 'Joue un rythme qui balance.',
    newSkill: 'La noire pointée et la croche',
    explain: 'La noire pointée dure un battement et demi. La croche qui suit est courte : « loooong, court ».',
    gestures: [
      {
        text: 'Tape la pulsation et dis « un… deux ET » : la croche tombe sur le « et ».',
        illustration: 'compter-pulsation',
        checks: ['Ma note courte arrive juste avant le temps 3'],
      },
    ],
    exercises: [
      { title: 'Le balancement', voices: [strings('E4:1.5 D4:0.5 C4:2 | F4:1.5 E4:0.5 D4:2 | G4:1.5 F4:0.5 E4 D4 | C4:2 r:2')] },
      { title: 'Le refrain caché', origin: ORIGINS.joie, voices: [strings('E4 E4 F4 G4 | G4 F4 E4 D4 | E4:1.5 D4:0.5 D4:2 | D4:1.5 C4:0.5 C4:2')] },
    ],
  }),
  unit({
    id: 'guitar-2-5',
    title: 'Concert : Hymne à la joie',
    goal: 'Joue un air célèbre de Beethoven.',
    explain: 'C’est ton concert ! Suis la tablature, respire à la fin de chaque phrase.',
    exercises: [{ title: 'Hymne à la joie', origin: ORIGINS.joie, voices: [strings(JOIE_THEME)] }],
  }),
];
