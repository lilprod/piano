import type { Chart, Instrument, World } from '../contracts';
import { CHORD_SHAPES } from './chords';
import { guitar1 } from './lessons/guitar-1';
import { guitar2 } from './lessons/guitar-2';
import { guitar3 } from './lessons/guitar-3';
import { guitar4 } from './lessons/guitar-4';
import { guitar5 } from './lessons/guitar-5';
import { piano1 } from './lessons/piano-1';
import { piano2 } from './lessons/piano-2';
import { piano3 } from './lessons/piano-3';
import { piano4 } from './lessons/piano-4';
import { piano5 } from './lessons/piano-5';
import { piano6 } from './lessons/piano-6';
import { guitarSongs } from './songs/guitar';
import { pianoSongs } from './songs/piano';
import type { ContentData, LessonUnit } from './types';

const units: LessonUnit[] = [
  ...[piano1, piano2, piano3, piano4, piano5, piano6].flat(),
  ...[guitar1, guitar2, guitar3, guitar4, guitar5].flat(),
];
const songs: Chart[] = [...pianoSongs, ...guitarSongs];

const WORLD_TITLES: Record<Instrument, string[]> = {
  piano: ['Les premières touches', 'Les cinq doigts', 'Les deux mains', 'Ensemble', 'Les gammes', 'De nouveaux accords'],
  guitar: ['Les cordes à vide', 'Les premières cases', 'Les accords', 'La rythmique', 'Les gammes'],
};

const worlds: World[] = (['piano', 'guitar'] as const).flatMap((instrument) =>
  WORLD_TITLES[instrument].flatMap((title, index) => {
    const id = `${instrument}-${index + 1}`;
    const lessonIds = units.filter((unit) => unit.lesson.worldId === id).map((unit) => unit.lesson.id);
    return lessonIds.length > 0 ? [{ id, instrument, order: index + 1, title, lessonIds }] : [];
  }),
);

export const contentData: ContentData = {
  worlds,
  lessons: units.map((unit) => unit.lesson),
  charts: [...units.flatMap((unit) => unit.exercises), ...songs],
  chordShapes: Object.values(CHORD_SHAPES),
  teaches: Object.fromEntries(units.map((unit) => [unit.lesson.id, unit.teaches])),
};
