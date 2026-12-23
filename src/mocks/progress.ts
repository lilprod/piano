import type { Profile, ProgressStore, Recording, Settings } from '../contracts';
import { guitarChart, pianoChart } from './charts';

/** En mémoire : tout est perdu au rechargement. */
export function createMockProgress(): ProgressStore {
  const profile: Profile = {
    schemaVersion: 1,
    instrument: 'piano',
    xp: 0,
    level: 1,
    streak: { days: 0, lastDay: null, jokerUsedWeek: null },
    badges: [],
    lessons: {},
  };
  let settings: Settings = {
    noteNames: 'solfege',
    volume: 0.8,
    reducedMotion: false,
    leftHanded: false,
    preferredSource: null,
    latencyMs: {},
  };
  const recordings = new Map<string, Recording>();

  return {
    load: async () => structuredClone({ profile, settings }),
    isPersistent: () => false,
    setInstrument: async (instrument) => {
      profile.instrument = instrument;
    },
    recordRun: async () => ({ xpGained: 0, newBadges: [], unlockedLessonIds: [] }),
    saveSettings: async (next) => {
      settings = structuredClone(next);
    },
    isUnlocked: () => true,
    reviewChart: () => null,
    dailyChallenge: (instrument) => (instrument === 'piano' ? pianoChart : guitarChart),
    saveRecording: async (recording) => {
      recordings.set(recording.id, recording);
    },
    listRecordings: async () => [...recordings.values()],
    deleteRecording: async (id) => {
      recordings.delete(id);
    },
    exportData: async () => JSON.stringify({ profile, settings }),
    importData: async (json) => {
      JSON.parse(json);
    },
  };
}
