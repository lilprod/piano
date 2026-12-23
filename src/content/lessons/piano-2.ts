import { JOIE_THEME } from '../melodies';
import { ORIGINS } from '../origins';
import type { LessonUnit } from '../types';
import { right, unit } from '../unit';

export const piano2: LessonUnit[] = [
  unit({
    id: 'piano-2-1',
    title: 'Le fa arrive',
    goal: 'Ajoute un quatrième doigt.',
    newSkill: 'Le fa (doigt 4)',
    explain: 'Le fa est juste à droite du mi. C’est l’annulaire, ton doigt 4, qui le joue.',
    highlight: [65],
    gestures: [
      {
        text: 'Pose un doigt par touche, de do à fa. Soulève l’annulaire seul, doucement, puis laisse-le retomber.',
        illustration: 'piano-quatre-doigts',
        checks: ['Les autres doigts restent posés', 'Ma main ne tourne pas'],
      },
    ],
    exercises: [
      { title: 'La colline', voices: [right('C4 D4 E4 F4 | E4 D4 C4:2 | E4 F4 E4 F4 | E4 D4 C4:2')] },
      { title: 'Cache-cache', voices: [right('F4 F4 E4:2 | D4 D4 C4:2 | C4 E4 D4 F4 | E4 D4 C4:2')] },
    ],
    teaches: { midi: [65] },
  }),
  unit({
    id: 'piano-2-2',
    title: 'La main complète',
    goal: 'Utilise tes cinq doigts.',
    newSkill: 'Le sol (doigt 5)',
    explain: 'Le sol vient après le fa. Le petit doigt, ton doigt 5, le joue.',
    highlight: [67],
    gestures: [
      {
        text: 'Pose les cinq doigts de do à sol. Le petit doigt reste arrondi, il joue sur sa pointe.',
        illustration: 'piano-cinq-doigts',
        checks: ['Mon petit doigt ne s’écrase pas', 'Mes cinq doigts sont sur cinq touches'],
      },
    ],
    exercises: [
      { title: 'Au sommet', voices: [right('C4 D4 E4 F4 | G4:2 G4:2 | F4 E4 D4 E4 | C4:2 r:2')] },
      { title: 'La fanfare', voices: [right('C4 E4 G4:2 | G4 E4 C4:2 | D4 F4 E4 G4 | F4 D4 C4:2')] },
    ],
    teaches: { midi: [67] },
  }),
  unit({
    id: 'piano-2-3',
    title: 'Des phrases qui respirent',
    goal: 'Répète une note et fais respirer la musique.',
    newSkill: 'Les notes répétées et le phrasé',
    explain: 'Une phrase musicale est comme une phrase que tu dis : on la joue liée, puis on respire.',
    gestures: [
      {
        text: 'Lie les notes d’une phrase. À la fin, lève doucement le poignet, comme pour respirer.',
        illustration: 'piano-poignet-respire',
        checks: ['La touche remonte entre deux notes pareilles', 'Mon poignet se lève à la fin de la phrase'],
      },
    ],
    exercises: [
      { title: 'La pluie', voices: [right('G4 G4 G4 E4 | F4 F4 F4 D4 | E4 E4 E4 C4 | D4 D4 C4 r')] },
      { title: 'Question, réponse', voices: [right('C4 E4 E4 E4 | G4 G4 E4:2 | F4 F4 D4 D4 | E4 D4 C4:2')] },
    ],
  }),
  unit({
    id: 'piano-2-4',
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
      { title: 'Le balancement', voices: [right('E4:1.5 D4:0.5 C4:2 | F4:1.5 E4:0.5 D4:2 | G4:1.5 F4:0.5 E4 D4 | C4:2 r:2')] },
      { title: 'Le refrain caché', origin: ORIGINS.joie, voices: [right('E4 E4 F4 G4 | G4 F4 E4 D4 | E4:1.5 D4:0.5 D4:2 | D4:1.5 C4:0.5 C4:2')] },
    ],
  }),
  unit({
    id: 'piano-2-5',
    title: 'Concert : Hymne à la joie',
    goal: 'Joue un air célèbre de Beethoven.',
    explain: 'C’est ton concert ! Suis la partition, respire à la fin de chaque phrase.',
    exercises: [{ title: 'Hymne à la joie', origin: ORIGINS.joie, voices: [right(JOIE_THEME)] }],
  }),
];
