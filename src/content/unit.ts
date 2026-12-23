/** Construit une leçon type (docs/PROGRAMME.md) à partir de ce qui lui est propre. */
import type { AidLevel, Chart, Instrument, LessonStep } from '../contracts';
import { buildChart, type Voice } from './notation';
import type { LessonUnit, Teaches } from './types';

export interface Gesture {
  text: string;
  illustration: string;
  checks: string[];
}

export interface Exercise {
  title: string;
  voices: Voice[];
  origin?: string;
}

export interface UnitSpec {
  id: string;
  title: string;
  goal: string;
  /** Absent : la leçon est le concert du monde. */
  newSkill?: string;
  explain: string;
  highlight?: number[];
  gestures?: Gesture[];
  /** Le premier s'apprend (attente puis flux), le dernier est le défi. */
  exercises: Exercise[];
  beatsPerBar?: number;
  teaches?: Teaches;
}

const BPM = [60, 72, 80, 80];
const AID: AidLevel[] = ['full', 'partial', 'partial', 'score'];
const CONCERT_AID: AidLevel[] = ['score', 'score', 'score', 'memory'];

export const right = (bars: string): Voice => ({
  hand: 'right',
  fingers: { C4: 1, D4: 2, E4: 3, F4: 4, G4: 5 },
  bars,
});
/** Position de do à la main gauche ; les accords gardent le petit doigt ou le pouce aux mêmes places. */
export const left = (bars: string): Voice => ({
  hand: 'left',
  fingers: { B2: 5, C3: 5, D3: 4, E3: 3, F3: 2, G3: 1, A3: 1 },
  bars,
});
const TRIADS = {
  C: 'C3+E3+G3=C',
  F: 'C3+F3+A3=F',
  G: 'B2+D3+G3=G',
};
/** Accords plaqués à la main gauche, un par mesure à quatre temps : `triads('C F G C')`. */
export const triads = (chords: string): Voice =>
  left(
    chords
      .split(' ')
      .map((chord) => `${TRIADS[chord as keyof typeof TRIADS]}:4`)
      .join(' | '),
  );
export const strings = (bars: string): Voice => ({ bars });

export function unit(spec: UnitSpec): LessonUnit {
  const [name, world = '1', rank = '1'] = spec.id.split('-');
  const instrument = name as Instrument;
  const level = Number(world);
  const isConcert = spec.newSkill === undefined;
  const exercises: Chart[] = spec.exercises.map((exercise, index) =>
    buildChart({
      id: `${spec.id}-ex${index + 1}`,
      title: exercise.title,
      origin: exercise.origin ?? 'Exercice original',
      instrument,
      kind: 'exercise',
      bpm: BPM[level - 1] ?? 60,
      beatsPerBar: spec.beatsPerBar ?? 4,
      difficulty: level as Chart['difficulty'],
      voices: exercise.voices,
    }),
  );
  const first = exercises[0]!.id;
  const last = exercises[exercises.length - 1]!.id;
  const previous =
    Number(rank) > 1
      ? `${instrument}-${level}-${Number(rank) - 1}`
      : level > 1
        ? `${instrument}-${level - 1}-5`
        : undefined;
  const steps: LessonStep[] = [
    { kind: 'explain', text: spec.explain, ...(spec.highlight && { highlight: spec.highlight }) },
    ...(spec.gestures ?? []).map((gesture): LessonStep => ({ kind: 'gesture', ...gesture })),
    { kind: 'practice', chartId: first, mode: 'wait', speed: 1 },
    { kind: 'practice', chartId: first, mode: 'flow', speed: 0.7 },
    { kind: 'challenge', chartId: last, aid: (isConcert ? CONCERT_AID : AID)[level - 1] ?? 'full' },
  ];
  return {
    lesson: {
      id: spec.id,
      worldId: `${instrument}-${level}`,
      instrument,
      title: spec.title,
      goal: spec.goal,
      newSkill: spec.newSkill ?? 'Concert',
      requires: previous ? [previous] : [],
      steps,
      isConcert,
    },
    exercises,
    teaches: spec.teaches ?? {},
  };
}
