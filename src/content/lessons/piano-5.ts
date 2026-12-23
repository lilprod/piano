import { JOY } from '../melodies';
import { ORIGINS } from '../origins';
import type { LessonUnit } from '../types';
import type { Voice } from '../notation';
import { scale, unit } from '../unit';

/** Doigté de la gamme de do : le pouce sur do et sur fa. */
export const joyRight = (bars: string): Voice => ({
  hand: 'right',
  fingers: { C4: 1, D4: 2, E4: 3, F4: 1, G4: 2, A4: 3, B4: 4, C5: 5 },
  bars,
});

const UP = 'C4/1 D4/2 E4/3 F4/1 | G4/2 A4/3 B4/4 C5/5';
const DOWN = 'C5/5 B4/4 A4/3 G4/2 | F4/1 E4/3 D4/2 C4/1';

export const piano5: LessonUnit[] = [
  unit({
    id: 'piano-5-1',
    title: 'Le pouce passe dessous',
    goal: 'Monte huit notes avec cinq doigts.',
    newSkill: 'Le passage du pouce sous le majeur',
    explain: 'Une gamme, ce sont des notes qui se suivent comme un escalier. Après le mi, le pouce se glisse sous le majeur pour jouer le fa.',
    highlight: [60, 62, 64, 65, 67, 69, 71, 72],
    gestures: [
      {
        text: 'Joue do, ré, mi. Pendant que le majeur tient le mi, glisse ton pouce par-dessous jusqu’au fa.',
        illustration: 'piano-passage-pouce',
        checks: ['Mon pouce se prépare sous la main', 'Mon coude ne s’écarte pas', 'Le son reste lié'],
      },
    ],
    exercises: [
      { title: 'L’escalier', voices: [scale('right', `${UP} | ${UP}`)] },
      {
        title: 'Vers le sommet',
        voices: [scale('right', 'C4/1 E4/3 F4/1 A4/3 | G4:2/2 C5:2/5 | C5/5 B4/4 A4/3 B4/4 | C5:4/5')],
      },
    ],
    teaches: { midi: [71, 72] },
  }),
  unit({
    id: 'piano-5-2',
    title: 'La gamme de do',
    goal: 'Monte et redescends sans t’arrêter.',
    newSkill: 'La gamme de do, montée et descente',
    explain: 'En descendant, c’est l’inverse : après le fa joué par le pouce, le majeur passe par-dessus pour jouer le mi.',
    gestures: [
      {
        text: 'Descends jusqu’au fa avec le pouce, puis fais passer le majeur par-dessus jusqu’au mi.',
        illustration: 'piano-passage-retour',
        checks: ['Mon pouce reste souple', 'Mon poignet reste à la même hauteur'],
      },
    ],
    exercises: [
      { title: 'Aller et retour', voices: [scale('right', `${UP} | ${DOWN}`)] },
      {
        title: 'Le toboggan',
        voices: [scale('right', 'C5:2/5 B4:1.5/4 A4:0.5/3 | G4:2/2 E4/3 F4/1 | G4/2 F4/1 E4/3 D4/2 | C4:4/1')],
      },
    ],
  }),
  unit({
    id: 'piano-5-3',
    title: 'La gamme de la main gauche',
    goal: 'Monte la gamme de do avec la main gauche.',
    newSkill: 'La gamme de do, main gauche',
    explain: 'À gauche, on part du petit doigt. Après le sol joué par le pouce, le majeur passe par-dessus pour jouer le la.',
    highlight: [48, 50, 52, 53, 55, 57, 59, 60],
    gestures: [
      {
        text: 'Joue de do à sol. Fais passer ton majeur par-dessus le pouce pour atteindre le la. En descendant, le pouce repasse dessous.',
        illustration: 'piano-passage-main-gauche',
        checks: ['Ma main reste arrondie', 'Il n’y a pas de trou entre le sol et le la'],
      },
    ],
    exercises: [
      {
        title: 'L’escalier grave',
        voices: [scale('left', 'C3/5 D3/4 E3/3 F3/2 | G3/1 A3/3 B3/2 C4/1 | C4/1 B3/2 A3/3 G3/1 | F3/2 E3/3 D3/4 C3/5')],
      },
      {
        title: 'La basse qui se promène',
        voices: [scale('left', 'C3:2/5 E3:2/3 | F3/2 G3/1 A3:2/3 | B3/2 C4/1 B3/2 A3/3 | G3/1 E3/3 C3:2/5')],
      },
    ],
    teaches: { midi: [57, 59] },
  }),
  unit({
    id: 'piano-5-4',
    title: 'La gamme de sol',
    goal: 'Joue ta première touche noire.',
    newSkill: 'La gamme de sol et le fa dièse',
    explain: 'La gamme de sol a les mêmes doigts que celle de do. Une seule différence : le fa devient fa dièse, la touche noire juste à droite.',
    highlight: [67, 69, 71, 72, 74, 76, 78, 79],
    gestures: [
      {
        text: 'Pose le pouce sur le sol. Le fa dièse, une touche noire, se joue avec l’annulaire, ton doigt 4.',
        illustration: 'piano-gamme-sol',
        checks: ['Mon pouce passe sous le majeur après le si', 'Mon doigt 4 joue la touche noire'],
      },
    ],
    exercises: [
      {
        title: 'L’escalier de sol',
        voices: [
          scale('right', 'G4/1 A4/2 B4/3 C5/1 | D5/2 E5/3 F#5/4 G5/5 | G5/5 F#5/4 E5/3 D5/2 | C5/1 B4/3 A4/2 G4/1'),
        ],
      },
      {
        title: 'La clairière',
        voices: [scale('right', 'G4/1 B4/3 C5/1 E5/3 | D5:2/2 B4:2/3 | C5/1 D5/2 E5/3 F#5/4 | G5:4/5')],
      },
    ],
    teaches: { midi: [74, 76, 78, 79] },
  }),
  unit({
    id: 'piano-5-5',
    title: 'Concert : Joy to the World',
    goal: 'Joue un grand air qui commence par ta gamme.',
    explain: 'C’est ton concert ! Le début, c’est la gamme de do qui descend. Tu la connais déjà.',
    exercises: [{ title: 'Joy to the World', origin: ORIGINS.joy, voices: [joyRight(JOY)] }],
  }),
];
