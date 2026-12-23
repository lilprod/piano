import { PULSE } from '../gestures';
import { CLAIR_PHRASE } from '../melodies';
import { ORIGINS } from '../origins';
import type { LessonUnit } from '../types';
import { right, unit } from '../unit';
import { piano11 } from './piano-1-1';

export const piano1: LessonUnit[] = [
  piano11,
  unit({
    id: 'piano-1-2',
    title: 'Ré et mi',
    goal: 'Monte et descends avec trois doigts.',
    newSkill: 'Le ré (doigt 2) et le mi (doigt 3)',
    explain: 'À droite du do viennent le ré, puis le mi. Le pouce joue do, l’index ré, le majeur mi.',
    highlight: [60, 62, 64],
    gestures: [
      {
        text: 'Pose le pouce, l’index et le majeur sur do, ré et mi. Chaque doigt reste sur sa touche.',
        illustration: 'piano-trois-doigts',
        checks: ['Un doigt par touche', 'Mon poignet reste à la hauteur du clavier'],
      },
    ],
    exercises: [
      { title: 'Le petit escalier', voices: [right('C4 D4 E4 r | E4 D4 C4 r | C4 D4 E4 r | E4 D4 C4 r')] },
      { title: 'Saute-mouton', voices: [right('E4 D4 C4 r | E4 D4 C4 r | C4 E4 C4 E4 | E4 D4 C4 r')] },
    ],
    teaches: { midi: [62, 64] },
  }),
  unit({
    id: 'piano-1-3',
    title: 'Le rythme qui marche',
    goal: 'Joue des noires bien régulières.',
    newSkill: 'La noire et la pulsation',
    explain: 'La musique a un cœur qui bat : la pulsation. Une noire dure un battement.',
    gestures: [PULSE],
    exercises: [
      { title: 'La marche', voices: [right('C4 C4 D4 D4 | E4 E4 D4 D4 | C4 D4 E4 D4 | C4 C4 C4 r')] },
      { title: 'La promenade', voices: [right('E4 E4 D4 C4 | D4 D4 E4 r | E4 D4 C4 D4 | E4 D4 C4 r')] },
    ],
  }),
  unit({
    id: 'piano-1-4',
    title: 'Les notes longues',
    goal: 'Tiens une note pendant deux battements.',
    newSkill: 'La blanche',
    explain: 'Une blanche dure deux battements. Garde la touche enfoncée et compte « 1, 2 ».',
    gestures: [
      {
        text: 'Joue un do et garde ton doigt au fond de la touche pendant que tu comptes « 1, 2 ».',
        illustration: 'piano-tenir-note',
        checks: ['La note sonne pendant les deux temps', 'Je relâche sans lever haut le doigt'],
      },
    ],
    exercises: [
      { title: 'Les grands pas', voices: [right('C4 D4 E4:2 | E4 D4 C4:2 | C4:2 E4:2 | D4:2 C4:2')] },
      { title: 'La berceuse', voices: [right('E4:2 D4 C4 | D4:2 E4:2 | E4 E4 D4 D4 | C4:2 r:2')] },
    ],
  }),
  unit({
    id: 'piano-1-5',
    title: 'Concert : Au clair de la lune',
    goal: 'Joue ta première chanson.',
    explain: 'C’est ton premier concert ! Tu connais déjà toutes ces notes. Respire et joue tranquillement.',
    exercises: [{ title: 'Au clair de la lune', origin: ORIGINS.clair, voices: [right(CLAIR_PHRASE)] }],
  }),
];
