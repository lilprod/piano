import type { Chart, EngineState, GameEngine, RunOptions, RunResult } from '../contracts';

/** Fait avancer le temps et finit la partie. Ne juge rien : le résultat est fixe et inventé. */
export function createMockEngine(): GameEngine {
  let run: { chart: Chart; options: RunOptions; startTime: number } | undefined;
  let pausedAt: number | undefined;
  let beat = 0;
  let finished = false;

  return {
    start: (chart, options, time) => {
      run = { chart, options, startTime: time };
      pausedAt = undefined;
      beat = 0;
      finished = false;
    },
    handle: () => {},
    tick: (time): EngineState => {
      let status: EngineState['status'] = 'idle';
      if (run) {
        const { chart, options, startTime } = run;
        const end = Math.max(0, ...chart.notes.map((note) => note.startBeat + note.durationBeats));
        if (pausedAt === undefined) {
          beat = ((time - startTime) * chart.bpm * options.speed) / 60;
        }
        finished = beat >= end;
        status = finished ? 'finished' : pausedAt === undefined ? 'running' : 'paused';
      }
      return { status, beat, combo: 0, accuracy: 0, results: new Map() };
    },
    pause: (time) => {
      pausedAt ??= time;
    },
    resume: (time) => {
      if (run && pausedAt !== undefined) run.startTime += time - pausedAt;
      pausedAt = undefined;
    },
    result: (): RunResult | null => {
      if (!run || !finished) return null;
      const { chart, options } = run;
      return {
        chartId: chart.id,
        instrument: chart.instrument,
        context: options.source === 'midi' || options.source === 'mic' ? 'real' : 'virtual',
        mode: options.mode,
        aid: options.aid,
        speed: options.speed,
        accuracy: 0.85,
        stars: 2,
        maxCombo: chart.notes.length,
        perNote: chart.notes.map((note) => ({ noteId: note.id, judgement: 'good', offsetMs: 0 })),
      };
    },
  };
}
