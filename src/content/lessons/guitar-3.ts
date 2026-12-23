import { FINGER_BREAK } from '../gestures';
import type { LessonUnit } from '../types';
import { strings, unit } from '../unit';

export const guitar3: LessonUnit[] = [
  unit({
    id: 'guitar-3-1',
    title: 'Ton premier accord',
    goal: 'Fais sonner six cordes ensemble.',
    newSkill: 'L’accord de mi mineur (Em)',
    explain: 'Un accord, c’est plusieurs notes à la fois. Em se joue avec deux doigts et les six cordes.',
    gestures: [
      {
        text: 'Majeur sur la corde 5, annulaire sur la corde 4, tous deux à la case 2. Gratte les six cordes vers le bas.',
        illustration: 'guitar-accord-em',
        checks: ['Les six cordes sonnent', 'Aucune corde ne grésille'],
      },
      FINGER_BREAK,
    ],
    exercises: [
      { title: 'La cloche grave', voices: [strings('Em:4 | Em:4 | Em:2 Em:2 | Em:4')] },
      { title: 'Le tambour', voices: [strings('Em:2 Em:2 | Em:4 | Em:2 Em:2 | Em:1 Em:1 Em:2')] },
    ],
    teaches: { chords: ['Em'] },
  }),
  unit({
    id: 'guitar-3-2',
    title: 'Changer d’accord',
    goal: 'Passe de Em à Am.',
    newSkill: 'L’accord de la mineur (Am)',
    explain: 'Am ressemble à Em : les doigts descendent d’une corde et l’index s’ajoute. On gratte cinq cordes.',
    gestures: [
      {
        text: 'Index case 1 corde 2, majeur case 2 corde 4, annulaire case 2 corde 3. Gratte à partir de la corde 5.',
        illustration: 'guitar-accord-am',
        checks: ['Je ne touche pas la corde 6', 'Je déplace mes doigts ensemble'],
      },
    ],
    exercises: [
      { title: 'Ombre et lumière', voices: [strings('Em:4 | Am:4 | Em:4 | Am:4')] },
      { title: 'La vague', voices: [strings('Am:2 Am:2 | Em:2 Em:2 | Am:4 | Em:4')] },
    ],
    teaches: { chords: ['Am'] },
  }),
  unit({
    id: 'guitar-3-3',
    title: 'Le do majeur',
    goal: 'Enchaîne Am et C.',
    newSkill: 'L’accord de do (C)',
    explain: 'De Am à C, un seul doigt voyage : l’annulaire passe de la corde 3 à la corde 5, case 3.',
    gestures: [
      {
        text: 'Garde l’index et le majeur de Am. Pose l’annulaire case 3 corde 5. Gratte à partir de la corde 5.',
        illustration: 'guitar-accord-c',
        checks: ['L’index et le majeur ne bougent pas', 'La corde 1 sonne bien à vide'],
      },
    ],
    exercises: [
      { title: 'Le doigt voyageur', voices: [strings('Am:4 | C:4 | Am:4 | C:4')] },
      { title: 'Le retour', voices: [strings('C:2 C:2 | Am:2 Am:2 | C:2 Am:2 | C:4')] },
    ],
    teaches: { chords: ['C'] },
  }),
  unit({
    id: 'guitar-3-4',
    title: 'Sol et ré',
    goal: 'Joue deux grands accords majeurs.',
    newSkill: 'Les accords de sol (G) et de ré (D)',
    explain: 'G utilise les six cordes. D n’en utilise que quatre, les plus fines.',
    gestures: [
      {
        text: 'Pour G : majeur case 3 corde 6, index case 2 corde 5, annulaire case 3 corde 1.',
        illustration: 'guitar-accord-g',
        checks: ['Les six cordes sonnent'],
      },
      {
        text: 'Pour D : index case 2 corde 3, annulaire case 3 corde 2, majeur case 2 corde 1. Gratte à partir de la corde 4.',
        illustration: 'guitar-accord-d',
        checks: ['Je ne touche pas les cordes 5 et 6', 'Mes doigts forment un petit triangle'],
      },
    ],
    exercises: [
      { title: 'Le soleil', voices: [strings('G:4 | D:4 | G:4 | D:4')] },
      { title: 'La fête', voices: [strings('G:2 G:2 | D:2 D:2 | G:2 D:2 | G:4')] },
    ],
    teaches: { chords: ['G', 'D'] },
  }),
  unit({
    id: 'guitar-3-5',
    title: 'Concert : l’étude des accords',
    goal: 'Enchaîne quatre accords sans t’arrêter.',
    explain: 'C’est ton concert ! Regarde l’accord suivant un peu avant de changer.',
    exercises: [
      {
        title: 'Étude des quatre accords',
        voices: [strings('G:2 G:2 | D:2 D:2 | Em:2 Em:2 | C:2 C:2 | G:2 G:2 | D:2 D:2 | Em:2 C:2 | G:4')],
      },
    ],
  }),
];
