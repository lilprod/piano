/** Règles de jugement de docs/JEU_AUDIO.md. */
import type { InputSource, Judgement, PlayContext } from '../contracts';

type Hit = Exclude<Judgement, 'miss'>;

/** Écarts maximaux en secondes, bornes incluses. */
export const WINDOWS: Record<'standard' | 'mic', Record<Hit, number>> = {
  standard: { perfect: 0.05, good: 0.1, ok: 0.16 },
  mic: { perfect: 0.09, good: 0.14, ok: 0.2 },
};

export const WEIGHTS: Record<Judgement, number> = { perfect: 1, good: 0.9, ok: 0.6, miss: 0 };

export const MIN_MIC_CONFIDENCE = 0.6;

/**
 * Notes en trop qui comptent comme des notes attendues de poids nul : celles au-delà de 10 % des
 * notes attendues, arrondis au-dessus. Aucune au micro, dont la détection peut inventer des notes.
 */
export function penalizedExtras(extras: number, expected: number, source: InputSource): number {
  // Division par 10 : 0.1 * 30 donnerait 3,0000000000000004, donc une tolérance de 4.
  return source === 'mic' ? 0 : Math.max(0, extras - Math.ceil(expected / 10));
}

/** Tolérance d'arrondi des nombres flottants. */
export const EPSILON = 1e-6;

export function windowsFor(source: InputSource): Record<Hit, number> {
  return source === 'mic' ? WINDOWS.mic : WINDOWS.standard;
}

export function judge(offsetSeconds: number, source: InputSource): Judgement {
  const gap = Math.abs(offsetSeconds) - EPSILON;
  const windows = windowsFor(source);
  if (gap <= windows.perfect) return 'perfect';
  if (gap <= windows.good) return 'good';
  if (gap <= windows.ok) return 'ok';
  return 'miss';
}

export function starsFor(accuracy: number): 0 | 1 | 2 | 3 {
  if (accuracy >= 0.95 - EPSILON) return 3;
  if (accuracy >= 0.8 - EPSILON) return 2;
  if (accuracy >= 0.6 - EPSILON) return 1;
  return 0;
}

export function contextOf(source: InputSource): PlayContext {
  return source === 'midi' || source === 'mic' ? 'real' : 'virtual';
}
