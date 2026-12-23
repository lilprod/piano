import type { World } from '../contracts';
import { CHORD_SHAPES } from './chords';
import { guitar11 } from './lessons/guitar-1-1';
import { piano11 } from './lessons/piano-1-1';
import type { ContentData, LessonUnit } from './types';

const units: LessonUnit[] = [piano11, guitar11];

const worlds: World[] = [
  { id: 'piano-1', instrument: 'piano', order: 1, title: 'Les premières touches', lessonIds: ['piano-1-1'] },
  { id: 'guitar-1', instrument: 'guitar', order: 1, title: 'Les cordes à vide', lessonIds: ['guitar-1-1'] },
];

export const contentData: ContentData = {
  worlds,
  lessons: units.map((unit) => unit.lesson),
  charts: units.flatMap((unit) => unit.exercises),
  chordShapes: Object.values(CHORD_SHAPES),
  teaches: Object.fromEntries(units.map((unit) => [unit.lesson.id, unit.teaches])),
};
