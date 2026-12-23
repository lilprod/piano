import { MAMAN_A } from '../melodies';
import { ORIGINS } from '../origins';
import type { LessonUnit } from '../types';
import { left, right, unit } from '../unit';

const REST_4 = 'r:4 | r:4 | r:4 | r:4';

export const piano3: LessonUnit[] = [
  unit({
    id: 'piano-3-1',
    title: 'La main gauche se réveille',
    goal: 'Joue cinq notes avec la main gauche.',
    newSkill: 'La main gauche, de do3 à sol3',
    explain: 'La main gauche joue plus bas. Le petit doigt prend le do grave, le pouce le sol.',
    highlight: [48, 50, 52, 53, 55],
    gestures: [
      {
        text: 'Pose ta main gauche sur cinq touches : petit doigt sur le do à gauche du do central, pouce sur le sol.',
        illustration: 'piano-main-gauche',
        checks: ['Mon petit doigt gauche est sur le do', 'Mes doigts gauches sont arrondis'],
      },
    ],
    exercises: [
      { title: 'L’ours qui marche', voices: [left('C3 D3 E3:2 | E3 D3 C3:2 | E3 F3 G3:2 | G3 E3 C3:2')] },
      { title: 'La contrebasse', voices: [left('C3 E3 G3 E3 | F3 F3 D3:2 | E3 G3 F3 D3 | C3:2 r:2')] },
    ],
    teaches: { midi: [48, 50, 52, 53, 55] },
  }),
  unit({
    id: 'piano-3-2',
    title: 'Deux par temps',
    goal: 'Joue des croches bien égales.',
    newSkill: 'Les croches régulières',
    explain: 'Une croche dure un demi-battement. On en joue deux par temps : « 1 et 2 et ».',
    gestures: [
      {
        text: 'Tape la pulsation du pied et dis « 1 et 2 et 3 et 4 et », sans te presser.',
        illustration: 'compter-pulsation',
        checks: ['Mes « et » sont bien au milieu'],
      },
    ],
    exercises: [
      { title: 'Les petits pas', voices: [right('C4:0.5 D4:0.5 E4:0.5 F4:0.5 G4:2 | G4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:2 | C4:0.5 C4:0.5 D4 E4:0.5 E4:0.5 F4 | E4 D4 C4:2')] },
      { title: 'L’horloge', voices: [right('E4:0.5 G4:0.5 E4:0.5 G4:0.5 E4 C4 | D4:0.5 F4:0.5 D4:0.5 F4:0.5 D4:2 | C4:0.5 D4:0.5 E4:0.5 F4:0.5 G4 E4 | D4:0.5 E4:0.5 D4 C4:2')] },
    ],
  }),
  unit({
    id: 'piano-3-3',
    title: 'Un peu plus loin',
    goal: 'Déplace ta main pour attraper le la.',
    newSkill: 'Le la, en déplaçant la main',
    explain: 'Cinq doigts, six notes ! Pour jouer le la, toute la main glisse d’une touche vers la droite.',
    highlight: [69],
    gestures: [
      {
        text: 'Glisse la main sans la soulever haut : le pouce passe sur ré, le petit doigt arrive sur la. Puis reviens.',
        illustration: 'piano-deplacer-main',
        checks: ['Ma main reste arrondie', 'Je reviens sur le do sans chercher'],
      },
    ],
    exercises: [
      { title: 'L’étoile', voices: [right('C4 C4 G4 G4 | A4/5 A4/5 G4:2/4 | D4/1 F4/3 A4/5 F4/3 | G4:2/4 r:2')] },
      { title: 'Le cerf-volant', voices: [right('E4/2 F4/3 G4/4 A4/5 | A4/5 G4/4 F4/3 E4/2 | D4/1 A4/5 G4/4 E4/2 | D4:2/2 C4:2/1')] },
    ],
    teaches: { midi: [69] },
  }),
  unit({
    id: 'piano-3-4',
    title: 'Le relais',
    goal: 'Passe la mélodie d’une main à l’autre.',
    newSkill: 'Le relais entre les deux mains',
    explain: 'Une main chante, l’autre attend, puis elles échangent. La pulsation, elle, ne s’arrête pas.',
    gestures: [
      {
        text: 'Pose les deux mains : la gauche de do à sol en bas, la droite de do à sol au milieu. Elles restent posées.',
        illustration: 'piano-deux-mains',
        checks: ['Mes deux mains sont en place avant de commencer', 'La main qui attend reste détendue'],
      },
    ],
    exercises: [
      {
        title: 'L’écho',
        voices: [
          right('C4 D4 E4:2 | r:4 | E4 F4 G4:2 | r:4'),
          left('r:4 | C3 D3 E3:2 | r:4 | E3 F3 G3:2'),
        ],
      },
      {
        title: 'La conversation',
        voices: [
          right('E4 G4 r:2 | F4 D4 r:2 | E4 D4 C4 r | r:4'),
          left('r:2 E3 G3 | r:2 F3 D3 | r:4 | G3 E3 C3:2'),
        ],
      },
    ],
  }),
  unit({
    id: 'piano-3-5',
    title: 'Concert : Ah ! vous dirai-je, maman',
    goal: 'Joue un morceau entier avec tes deux mains.',
    explain: 'C’est ton concert ! Au milieu, la main gauche prend la mélodie, puis la droite la reprend.',
    exercises: [
      {
        title: 'Ah ! vous dirai-je, maman',
        origin: ORIGINS.maman,
        voices: [
          right(`${MAMAN_A} | ${REST_4} | ${MAMAN_A}`),
          left(`${REST_4} | G3 G3 F3 F3 | E3 E3 D3:2 | G3 G3 F3 F3 | E3 E3 D3:2 | ${REST_4}`),
        ],
      },
    ],
  }),
];
