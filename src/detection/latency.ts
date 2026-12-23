/** Calcul pur de la latence : de combien les frappes suivent-elles les clics ? */

/** Écart entre deux clics : 80 à la minute, confortable à suivre pour un enfant. */
export const CLICK_INTERVAL = 0.75;
/** Clics écoutés avant de compter les frappes. */
export const LEAD_IN_CLICKS = 4;
export const COUNTED_CLICKS = 10;
/** On anticipe parfois un clic, mais une enceinte Bluetooth peut retarder de plus de 300 ms. */
export const EARLIEST = -0.2;
export const LATEST = CLICK_INTERVAL + EARLIEST;

const MIN_TAPS = 7;
const MAX_OUTLIERS = 2;
/** Écart à la médiane au-delà duquel une frappe est une erreur isolée, en secondes. */
const OUTLIER = 0.1;
/** Dispersion acceptée : au-delà, la moyenne de dix frappes ne veut plus rien dire. */
const MAX_DEVIATION = 0.045;

export type LatencyFailure = 'calibration-silent' | 'calibration-unstable';
export type LatencyResult = { latencyMs: number } | { failure: LatencyFailure };

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** `clicks` et `taps` : instants en secondes, sur la même horloge, latence non corrigée. */
export function estimateLatency(clicks: number[], taps: number[]): LatencyResult {
  const offsets = clicks.flatMap((click) => {
    const tap = taps.find((time) => time >= click + EARLIEST && time < click + LATEST);
    return tap === undefined ? [] : [tap - click];
  });
  if (offsets.length < MIN_TAPS) return { failure: 'calibration-silent' };
  const middle = median(offsets);
  const kept = offsets.filter((offset) => Math.abs(offset - middle) <= OUTLIER);
  const mean = kept.reduce((sum, x) => sum + x, 0) / kept.length;
  const variance = kept.reduce((sum, x) => sum + (x - mean) ** 2, 0) / kept.length;
  // Écarter beaucoup de frappes cacherait la dispersion au lieu de la mesurer.
  if (offsets.length - kept.length > MAX_OUTLIERS || Math.sqrt(variance) > MAX_DEVIATION) {
    return { failure: 'calibration-unstable' };
  }
  // Frapper un peu avant le clic est humain ; une latence négative n'existe pas.
  return { latencyMs: Math.max(0, Math.round(1000 * mean)) };
}
