import type { InputError, InputSource, LatencyCalibrator } from '../contracts';

export function createLatencyCalibrator(): LatencyCalibrator {
  const latencies = new Map<InputSource, number>();
  return {
    /** La mesure arrive en phase 2 : d'ici là, seules les valeurs fournies par `set` servent. */
    async measure() {
      throw {
        code: 'unsupported',
        detail: 'La mesure de la latence n’est pas encore disponible',
      } satisfies InputError;
    },
    get: (source) => latencies.get(source) ?? 0,
    set(source, latencyMs) {
      latencies.set(source, Number.isFinite(latencyMs) ? latencyMs : 0);
    },
  };
}
