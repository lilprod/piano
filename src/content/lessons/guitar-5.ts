import { FINGER_BREAK } from '../gestures';
import { JOY, octaveDown } from '../melodies';
import { ORIGINS } from '../origins';
import type { LessonUnit } from '../types';
import { strings, unit } from '../unit';

export const guitar5: LessonUnit[] = [
  unit({
    id: 'guitar-5-1',
    title: 'La gamme de do',
    goal: 'Monte huit notes sur quatre cordes.',
    newSkill: 'La gamme de do, un doigt par case',
    explain: 'Une gamme, ce sont des notes qui se suivent comme un escalier. Chaque case a son doigt.',
    highlight: [48, 50, 52, 53, 55, 57, 59, 60],
    gestures: [
      {
        text: 'Case 1 avec l’index, case 2 avec le majeur, case 3 avec l’annulaire, case 4 avec le petit doigt.',
        illustration: 'guitar-un-doigt-par-case',
        checks: ['Chaque doigt garde sa case', 'Mon pouce reste derrière le manche'],
      },
      FINGER_BREAK,
    ],
    exercises: [
      { title: 'L’escalier', voices: [strings('C3 D3 E3 F3 | G3 A3 B3 C4 | C4 B3 A3 G3 | F3 E3 D3 C3')] },
      { title: 'La sentinelle', voices: [strings('C3 E3 G3 E3 | F3 A3 G3:2 | C4 B3 A3 G3 | F3 D3 C3:2')] },
    ],
    teaches: { positions: [{ string: 5, fret: 3 }, { string: 4, fret: 2 }, { string: 4, fret: 3 }] },
  }),
  unit({
    id: 'guitar-5-2',
    title: 'La gamme de sol',
    goal: 'Ajoute le fa dièse.',
    newSkill: 'La gamme de sol, avec le fa dièse',
    explain: 'La gamme de sol part de la corde 6. Son fa est un fa dièse : corde 4, case 4, avec le petit doigt.',
    highlight: [43, 45, 47, 48, 50, 52, 54, 55],
    gestures: [
      {
        text: 'Garde un doigt par case et tends le petit doigt jusqu’à la case 4, sans tourner la main.',
        illustration: 'guitar-un-doigt-par-case',
        checks: ['Le fa dièse sonne clair', 'Ma main ne glisse pas'],
      },
    ],
    exercises: [
      { title: 'L’escalier de sol', voices: [strings('G2 A2 B2 C3 | D3 E3 F#3 G3 | G3 F#3 E3 D3 | C3 B2 A2 G2')] },
      { title: 'La caravane', voices: [strings('G2 B2 D3:2 | E3 F#3 G3:2 | F#3 E3 D3 C3 | B2 A2 G2:2')] },
    ],
    teaches: { positions: [{ string: 6, fret: 3 }, { string: 5, fret: 2 }, { string: 4, fret: 4 }] },
  }),
  unit({
    id: 'guitar-5-3',
    title: 'La gamme des solos',
    goal: 'Joue cinq notes qui vont toujours bien ensemble.',
    newSkill: 'La gamme pentatonique de la mineur',
    explain: 'La pentatonique a cinq notes : la, do, ré, mi, sol. Beaucoup de solos de rock et de blues l’utilisent.',
    highlight: [45, 48, 50, 52, 55, 57, 60, 62, 64, 67],
    gestures: [
      {
        text: 'Sur chaque corde, deux notes seulement. Suis le dessin, de la corde 5 jusqu’à la corde 1.',
        illustration: 'guitar-gamme-penta',
        checks: ['Je joue deux notes par corde', 'Je connais mon chemin sans chercher'],
      },
    ],
    exercises: [
      {
        title: 'Le chemin',
        voices: [strings('A2 C3 D3 E3 | G3 A3 C4 D4 | E4 G4 E4 D4 | C4 A3 G3 E3 | D3 C3 A2:2')],
      },
      { title: 'Le riff', voices: [strings('A2 C3 A2 D3 | E3 G3 A3:2 | C4 A3 G3 E3 | D3 C3 A2:2')] },
    ],
  }),
  unit({
    id: 'guitar-5-4',
    title: 'Question, réponse',
    goal: 'Joue ton premier petit solo.',
    newSkill: 'Le solo en questions et réponses',
    explain: 'Un solo, c’est comme une conversation : une phrase pose une question, la suivante répond et finit sur le la.',
    exercises: [
      {
        title: 'Première conversation',
        voices: [strings('A3 C4 D4:2 | E4 D4 C4:2 | A3 C4 D4 E4 | D4 C4 A3:2')],
      },
      {
        title: 'Le grand solo',
        voices: [
          strings('E4:1.5 D4:0.5 C4 D4 | E4 G4 E4:2 | G4:1.5 E4:0.5 D4 C4 | A3:4 | C4 D4 E4 C4 | D4 C4 A3 G3 | E3 G3 A3 C4 | A3:4'),
        ],
      },
    ],
  }),
  unit({
    id: 'guitar-5-5',
    title: 'Concert : Joy to the World',
    goal: 'Joue un grand air qui commence par ta gamme.',
    explain: 'C’est ton concert ! Le début, c’est la gamme de do qui descend. Tu la connais déjà.',
    exercises: [{ title: 'Joy to the World', origin: ORIGINS.joy, voices: [strings(octaveDown(JOY))] }],
  }),
];
