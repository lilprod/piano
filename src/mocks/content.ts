import type { ContentCatalog, Instrument, Lesson, World } from '../contracts';
import { guitarChart, pianoChart } from './charts';

const charts = [pianoChart, guitarChart];

function lessonFor(instrument: Instrument, chartId: string): Lesson {
  return {
    id: `${instrument}-1-1`,
    worldId: `${instrument}-1`,
    instrument,
    title: 'Première note (factice)',
    goal: 'Jouer quatre fois la même note.',
    newSkill: 'La première note',
    requires: [],
    steps: [
      { kind: 'explain', text: 'Voici ta première note.' },
      { kind: 'gesture', text: 'Installe-toi.', illustration: 'posture', checks: ['Je suis bien assis'] },
      { kind: 'practice', chartId, mode: 'wait', speed: 1 },
      { kind: 'challenge', chartId, aid: 'full' },
    ],
    isConcert: false,
  };
}

const lessons = [lessonFor('piano', pianoChart.id), lessonFor('guitar', guitarChart.id)];

export function createMockContent(): ContentCatalog {
  return {
    worlds: (instrument): World[] => [
      {
        id: `${instrument}-1`,
        instrument,
        order: 1,
        title: 'Premier monde (factice)',
        lessonIds: [`${instrument}-1-1`],
      },
    ],
    lesson: (id) => lessons.find((lesson) => lesson.id === id),
    chart: (id) => charts.find((chart) => chart.id === id),
    songs: (instrument) => charts.filter((chart) => chart.instrument === instrument),
    chordShape: (name) =>
      name === 'Em'
        ? { name, frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0] }
        : undefined,
  };
}
