import type { Chart, ChordName, ChordShape, GuitarString, Lesson, World } from '../contracts';

/** Ce qu'une leçon enseigne de neuf ; le validateur s'en sert, l'application non. */
export interface Teaches {
  /** Piano : hauteurs MIDI. */
  midi?: number[];
  /** Guitare : positions sur le manche. */
  positions?: { string: GuitarString; fret: number }[];
  chords?: ChordName[];
}

export interface LessonUnit {
  lesson: Lesson;
  exercises: Chart[];
  teaches: Teaches;
}

export interface ContentData {
  worlds: World[];
  lessons: Lesson[];
  /** Exercices et chansons. */
  charts: Chart[];
  chordShapes: ChordShape[];
  teaches: Record<string, Teaches>;
}
