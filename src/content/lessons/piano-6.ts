import type { LessonUnit } from '../types';
import { right, triads, unit, type Gesture } from '../unit';

const chordGesture = (text: string, illustration: string, check: string): Gesture => ({
  text,
  illustration,
  checks: ['Les trois notes partent ensemble', check],
});

export const piano6: LessonUnit[] = [
  unit({
    id: 'piano-6-1',
    title: 'L’accord de la mineur',
    goal: 'Passe d’un accord joyeux à un accord plus doux.',
    newSkill: 'L’accord de la mineur',
    explain: 'La mineur sonne plus doux, un peu triste. Do, mi et la : depuis l’accord de do, seul le pouce monte sur le la.',
    highlight: [48, 52, 57],
    gestures: [
      chordGesture(
        'Main gauche : petit doigt sur do, majeur sur mi, pouce sur la.',
        'piano-accord-am',
        'Mes deux premiers doigts restent sur do et mi',
      ),
    ],
    exercises: [
      { title: 'Soleil et nuage', voices: [triads('C Am C Am')] },
      {
        title: 'La rêverie',
        voices: [right('E4 G4 E4:2 | E4/2 A4/5 E4:2/2 | G4 F4 E4 D4 | C4 D4 E4:2'), triads('C Am C Am')],
      },
    ],
    teaches: { chords: ['Am'] },
  }),
  unit({
    id: 'piano-6-2',
    title: 'L’accord de ré mineur',
    goal: 'Ajoute un deuxième accord mineur.',
    newSkill: 'L’accord de ré mineur',
    explain: 'Ré mineur, c’est ré, fa et la. Le pouce reste sur le la, les deux autres doigts montent d’une touche.',
    highlight: [50, 53, 57],
    gestures: [
      chordGesture(
        'Depuis la mineur, garde le pouce sur la. Pose le petit doigt sur ré et le majeur sur fa.',
        'piano-accord-dm',
        'Mon pouce reste sur le la',
      ),
    ],
    exercises: [
      { title: 'La marche douce', voices: [triads('Am Dm F Am')] },
      {
        title: 'Sous la pluie',
        voices: [right('C4 E4/2 A4:2/5 | F4/3 E4/2 D4:2/1 | F4/3 G4/4 A4/5 F4/3 | E4:2/2 C4:2/1'), triads('Am Dm F Am')],
      },
    ],
    teaches: { chords: ['Dm'] },
  }),
  unit({
    id: 'piano-6-3',
    title: 'L’accord de mi mineur',
    goal: 'Enchaîne mi mineur avec do et sol.',
    newSkill: 'L’accord de mi mineur',
    explain: 'Mi mineur, c’est si, mi et sol. Il ressemble à l’accord de sol : seul le doigt du milieu change.',
    highlight: [47, 52, 55],
    gestures: [
      chordGesture(
        'Petit doigt sur le si grave, index sur mi, pouce sur sol.',
        'piano-accord-em',
        'Mon petit doigt et mon pouce ne bougent pas entre sol et mi mineur',
      ),
    ],
    exercises: [
      { title: 'Les trois portes', voices: [triads('C Em G C')] },
      {
        title: 'Le chemin creux',
        voices: [right('E4 F4 G4:2 | G4 F4 E4:2 | D4 E4 F4 D4 | C4:4'), triads('C Em G C')],
      },
    ],
    teaches: { chords: ['Em'] },
  }),
  unit({
    id: 'piano-6-4',
    title: 'Quatre accords, une mélodie',
    goal: 'Change d’accord à chaque mesure pendant que la droite chante.',
    newSkill: 'Enchaîner quatre accords sous une mélodie',
    explain: 'Beaucoup de chansons tournent sur quatre accords. Prépare le suivant avant la fin de la mesure.',
    gestures: [
      {
        text: 'La droite joue la mélodie sans s’arrêter. La gauche pose un accord au début de chaque mesure.',
        illustration: 'piano-deux-mains',
        checks: ['Mes deux mains partent ensemble', 'Je regarde l’accord suivant à l’avance'],
      },
    ],
    exercises: [
      {
        title: 'La boucle',
        voices: [right('E4 D4 C4 E4/2 | A4:2/5 E4:2/2 | F4/3 G4/4 A4/5 F4/3 | G4:4/4'), triads('C Am F G')],
      },
      {
        title: 'La balade',
        voices: [
          right('A4/5 G4/4 E4:2/2 | F4/3 E4/2 D4:2/1 | E4/2 F4/3 G4/4 E4/2 | A4:4/5 | C4 E4/2 A4:2/5 | D4/1 F4/3 A4:2/5 | G4/4 F4/3 E4/2 D4/1 | E4:4/2'),
          triads('Am Dm Em Am Am Dm Em Am'),
        ],
      },
    ],
  }),
  unit({
    id: 'piano-6-5',
    title: 'Concert : les six accords',
    goal: 'Joue une pièce entière avec tes six accords.',
    explain: 'C’est ton grand concert ! Six accords, deux mains, et toute la musique que tu as apprise.',
    exercises: [
      {
        title: 'Étude des six accords',
        voices: [
          right(
            [
              'E4 G4 E4 C4 | A4:2/5 E4:2/2 | F4/3 A4/5 G4/4 F4/3 | G4:2/4 D4:2/1',
              'E4 F4 G4 E4 | G4:2 E4:2 | F4 E4 D4 C4 | D4:4',
              'C4 E4/2 A4:2/5 | D4/1 F4/3 A4:2/5 | G4/4 F4/3 E4/2 D4/1 | E4:2 C4:2',
              'F4/3 G4/4 A4/5 F4/3 | F4/3 E4/2 D4:2/1 | D4 E4 F4 D4 | C4:4',
            ].join(' | '),
          ),
          triads('C Am F G C Em F G Am Dm Em Am F Dm G C'),
        ],
      },
    ],
  }),
];
