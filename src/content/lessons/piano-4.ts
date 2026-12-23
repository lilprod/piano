import { JINGLE_CHORUS, JINGLE_HARMONY } from '../melodies';
import { ORIGINS } from '../origins';
import type { LessonUnit } from '../types';
import { left, right, triads, unit, type Gesture } from '../unit';

const chordGesture = (text: string, check: string): Gesture => ({
  text,
  illustration: 'piano-accord',
  checks: ['Les trois notes partent ensemble', check],
});

export const piano4: LessonUnit[] = [
  unit({
    id: 'piano-4-1',
    title: 'Les deux mains ensemble',
    goal: 'Tiens une basse pendant que la droite chante.',
    newSkill: 'Mains ensemble, avec une basse tenue',
    explain: 'La gauche pose une ronde, qui dure quatre battements. La droite joue la mélodie par-dessus.',
    gestures: [
      {
        text: 'Enfonce les deux mains en même temps. La gauche reste au fond, la droite continue.',
        illustration: 'piano-deux-mains',
        checks: ['Les deux mains démarrent ensemble', 'Ma main gauche ne se relève pas trop tôt'],
      },
    ],
    exercises: [
      { title: 'Le bourdon', voices: [right('C4 D4 E4:2 | E4 D4 C4:2 | E4 F4 G4:2 | D4 D4 C4:2'), left('C3:4 | C3:4 | C3:4 | C3:4')] },
      { title: 'La rivière', voices: [right('E4 F4 G4 E4 | F4:2 A4:2/5 | G4 F4 E4 D4 | E4:2 C4:2'), left('C3:4 | F3:4 | G3:4 | C3:4')] },
    ],
  }),
  unit({
    id: 'piano-4-2',
    title: 'L’accord de do',
    goal: 'Joue trois notes d’un seul geste.',
    newSkill: 'L’accord de do',
    explain: 'Un accord, c’est plusieurs notes à la fois. Pour l’accord de do : do, mi et sol.',
    highlight: [48, 52, 55],
    gestures: [
      chordGesture('Main gauche : petit doigt sur do, majeur sur mi, pouce sur sol. Laisse tomber le poignet.', 'L’index et l’annulaire restent au-dessus des touches'),
    ],
    exercises: [
      { title: 'Les cloches', voices: [triads('C C C C')] },
      { title: 'Le carillon', voices: [right('E4 G4 E4 G4 | E4:2 C4:2 | D4 E4 F4 D4 | C4:4'), triads('C C C C')] },
    ],
    teaches: { chords: ['C'] },
  }),
  unit({
    id: 'piano-4-3',
    title: 'L’accord de fa',
    goal: 'Passe de do à fa.',
    newSkill: 'L’accord de fa',
    explain: 'Depuis l’accord de do, le petit doigt ne bouge pas : les deux autres doigts montent.',
    highlight: [48, 53, 57],
    gestures: [
      chordGesture('Garde le petit doigt sur do. Pose l’index sur fa et le pouce sur la.', 'Mon petit doigt reste sur le do'),
    ],
    exercises: [
      { title: 'Le va-et-vient', voices: [triads('C F C C')] },
      { title: 'La prairie', voices: [right('E4 F4 G4:2 | A4:2/5 F4:2 | G4 F4 E4 D4 | C4:4'), triads('C F C C')] },
    ],
    teaches: { chords: ['F'] },
  }),
  unit({
    id: 'piano-4-4',
    title: 'Sol et la ronde des accords',
    goal: 'Enchaîne do, fa et sol.',
    newSkill: 'L’accord de sol',
    explain: 'Pour l’accord de sol : si, ré et sol. Le pouce reste sur sol, les autres descendent.',
    highlight: [47, 50, 55],
    gestures: [
      chordGesture('Garde le pouce sur sol. Petit doigt sur le si, à gauche du do, et majeur sur ré.', 'Mon pouce reste sur le sol'),
    ],
    exercises: [
      { title: 'Trois amis', voices: [triads('C F G C')] },
      { title: 'La grande ronde', voices: [right('E4 G4 E4 C4 | F4 A4/5 F4:2 | D4 G4 F4 D4 | C4:4'), triads('C F G C')] },
    ],
    teaches: { chords: ['G'] },
  }),
  unit({
    id: 'piano-4-5',
    title: 'Concert : Jingle Bells',
    goal: 'Joue un refrain entier à deux mains, de mémoire.',
    explain: 'C’est ton grand concert ! Apprends-le tranquillement, puis joue sans regarder les notes.',
    exercises: [
      {
        title: 'Jingle Bells',
        origin: ORIGINS.jingle,
        voices: [right(JINGLE_CHORUS), triads(JINGLE_HARMONY)],
      },
    ],
  }),
];
