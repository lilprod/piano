/** État commun aux écrans : profil et réglages lus par les services. */
import { create } from 'zustand';
import { services } from '../app/services';
import type { InputSource, Instrument, Profile, Settings } from '../contracts';

interface AppState {
  status: 'loading' | 'ready' | 'error';
  profile: Profile | null;
  settings: Settings | null;
  /** Appareil choisi (interface USB, par exemple), gardé le temps de la visite. */
  devices: Partial<Record<InputSource, string>>;
  load(): Promise<void>;
  refresh(): Promise<void>;
  setInstrument(instrument: Instrument): Promise<void>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  setDevice(source: InputSource, deviceId: string): void;
}

function apply(settings: Settings) {
  services.audio.setVolume(settings.volume);
  for (const [source, latency] of Object.entries(settings.latencyMs)) {
    services.calibrator.set(source as InputSource, latency);
  }
  document.documentElement.dataset.reducedMotion = String(settings.reducedMotion);
}

export const useApp = create<AppState>()((set, get) => ({
  status: 'loading',
  profile: null,
  settings: null,
  devices: {},
  load: async () => {
    set({ status: 'loading' });
    try {
      await get().refresh();
    } catch {
      set({ status: 'error' });
    }
  },
  refresh: async () => {
    const { profile, settings } = await services.progress.load();
    apply(settings);
    set({ profile, settings, status: 'ready' });
  },
  setInstrument: async (instrument) => {
    const { profile } = get();
    if (profile) set({ profile: { ...profile, instrument } });
    await services.progress.setInstrument(instrument);
  },
  updateSettings: async (patch) => {
    const current = get().settings;
    if (!current) return;
    const settings = { ...current, ...patch };
    apply(settings);
    set({ settings });
    await services.progress.saveSettings(settings);
  },
  setDevice: (source, deviceId) => set({ devices: { ...get().devices, [source]: deviceId } }),
}));
