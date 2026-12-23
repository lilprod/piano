import { GRACE_CHORDS, strumQuarters } from '../melodies';
import { ORIGINS } from '../origins';
import type { LessonUnit } from '../types';
import { strings, unit, type Gesture } from '../unit';

/** Une mesure en croches : `eighths('G', 'C')` change d'accord au milieu. */
const eighths = (first: string, second = first) =>
  [first, first, first, first, second, second, second, second].map((chord) => `${chord}:0.5`).join(' ');

const upAndDown: Gesture = {
  text: 'Ta main descend sur les temps et remonte sur les « et », sans s’arrêter, le poignet souple.',
  illustration: 'guitar-aller-retour',
  checks: ['Ma main fait un mouvement continu', 'Mon poignet reste détendu'],
};

export const guitar4: LessonUnit[] = [
  unit({
    id: 'guitar-4-1',
    title: 'La main qui bat',
    goal: 'Gratte un coup par battement.',
    newSkill: 'La rythmique vers le bas, à la noire',
    explain: 'La rythmique, c’est le moteur de la chanson. Un coup vers le bas sur chaque temps.',
    gestures: [
      {
        text: 'Gratte vers le bas avec le poignet, pas avec tout le bras. Compte « 1, 2, 3, 4 ».',
        illustration: 'guitar-rythmique-bas',
        checks: ['Mes coups sont réguliers', 'Ma main ne s’arrête pas entre deux mesures'],
      },
    ],
    exercises: [
      { title: 'Le train', voices: [strings('Em Em Em Em | G G G G | Em Em Em Em | G G G G')] },
      { title: 'La locomotive', voices: [strings('G G G G | G G Em Em | G G Em Em | G G G:2')] },
    ],
  }),
  unit({
    id: 'guitar-4-2',
    title: 'Aller et retour',
    goal: 'Gratte en bas et en haut.',
    newSkill: 'L’aller-retour en croches',
    explain: 'Deux coups par battement : un vers le bas, un vers le haut. Compte « 1 et 2 et ».',
    gestures: [upAndDown],
    exercises: [
      { title: 'Le galop', voices: [strings(`${eighths('G')} | ${eighths('C')} | ${eighths('G')} | G:4`)] },
      { title: 'Le manège', voices: [strings(`${eighths('C')} | ${eighths('G')} | ${eighths('C')} | ${eighths('G')}`)] },
    ],
  }),
  unit({
    id: 'guitar-4-3',
    title: 'Sans s’arrêter',
    goal: 'Change d’accord pendant que la main continue.',
    newSkill: 'Changer d’accord sans arrêter la main',
    explain: 'La main droite ne s’arrête jamais. Les doigts de l’autre main changent pendant qu’elle bouge.',
    gestures: [
      {
        ...upAndDown,
        text: 'Continue l’aller-retour même si un doigt est en retard. Prépare l’accord suivant un peu à l’avance.',
        checks: ['Ma main continue pendant le changement'],
      },
    ],
    exercises: [
      { title: 'Le relais', voices: [strings(`${eighths('G', 'C')} | ${eighths('D')} | ${eighths('G', 'C')} | G:4`)] },
      { title: 'Le tourbillon', voices: [strings(`${eighths('G', 'D')} | ${eighths('C', 'G')} | ${eighths('C', 'D')} | ${eighths('G')}`)] },
    ],
  }),
  unit({
    id: 'guitar-4-4',
    title: 'Un, deux, trois',
    goal: 'Gratte une valse.',
    newSkill: 'La mesure à trois temps',
    explain: 'Ici chaque mesure a trois temps : « UN, deux, trois ». Appuie un peu plus sur le premier.',
    gestures: [
      {
        text: 'Gratte vers le bas sur chaque temps et balance-toi en comptant « UN, deux, trois ».',
        illustration: 'guitar-rythmique-bas',
        checks: ['Le premier coup est un peu plus fort', 'Je compte jusqu’à trois, pas quatre'],
      },
    ],
    beatsPerBar: 3,
    exercises: [
      { title: 'La petite valse', voices: [strings(strumQuarters('G C D G'))] },
      { title: 'La grande valse', voices: [strings(strumQuarters('Em C G D Em C D G'))] },
    ],
  }),
  unit({
    id: 'guitar-4-5',
    title: 'Concert : Amazing Grace',
    goal: 'Accompagne une chanson entière, de mémoire.',
    explain: 'C’est ton grand concert ! Chante l’air si tu veux : ta guitare l’accompagne.',
    beatsPerBar: 3,
    exercises: [
      { title: 'Amazing Grace', origin: ORIGINS.grace, voices: [strings(strumQuarters(GRACE_CHORDS))] },
    ],
  }),
];
