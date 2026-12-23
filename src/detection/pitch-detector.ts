import { Fft } from './fft';

/** Hauteurs écoutées, en hertz (docs/JEU_AUDIO.md). */
export const MIN_FREQUENCY = 75;
export const MAX_FREQUENCY = 1100;

export interface PitchEstimate {
  /** 0 si aucune hauteur n'est trouvée. Peut dépasser MAX_FREQUENCY : à l'appelant de filtrer. */
  frequency: number;
  /** Périodicité du signal, de 0 (bruit) à 1 (parfaitement périodique). */
  clarity: number;
}

/** Part du plus haut pic qu'un pic plus aigu doit atteindre pour être retenu. */
const PEAK_RATIO = 0.9;
/** Au-delà de ce résidu, un pic est soupçonné d'être l'octave du dessus. */
const OCTAVE_RESIDUAL = 0.04;
/** Le résidu à la période double doit être au moins ce nombre de fois plus faible. */
const OCTAVE_RESIDUAL_RATIO = 3;

/** Méthode MPM (McLeod) : autocorrélation normalisée, calculée par FFT. */
export class PitchDetector {
  private readonly fft: Fft;
  private readonly re: Float64Array;
  private readonly im: Float64Array;
  private readonly nsdf: Float64Array;
  private readonly maxLag: number;
  private readonly peakLags: number[] = [];
  private readonly peakValues: number[] = [];

  constructor(
    readonly sampleRate: number,
    readonly windowSize: number,
  ) {
    this.maxLag = Math.ceil(sampleRate / (MIN_FREQUENCY * 0.96));
    if (windowSize < 2 * this.maxLag) throw new RangeError('Fenêtre trop courte');
    let size = 2;
    while (size < windowSize + this.maxLag + 1) size *= 2;
    this.fft = new Fft(size);
    this.re = new Float64Array(size);
    this.im = new Float64Array(size);
    this.nsdf = new Float64Array(this.maxLag + 1);
  }

  /** `window` contient `windowSize` échantillons ; il n'est pas modifié. */
  detect(window: Float64Array): PitchEstimate {
    this.computeNsdf(window);
    const { nsdf, maxLag, peakLags, peakValues } = this;
    peakLags.length = 0;
    peakValues.length = 0;

    let lag = 1;
    while (lag < maxLag && nsdf[lag]! > 0) lag++;
    let highest = 0;
    while (lag < maxLag) {
      while (lag < maxLag && nsdf[lag]! <= 0) lag++;
      let best = -1;
      while (lag < maxLag && nsdf[lag]! > 0) {
        const isPeak = nsdf[lag]! >= nsdf[lag - 1]! && nsdf[lag]! >= nsdf[lag + 1]!;
        if (isPeak && (best < 0 || nsdf[lag]! > nsdf[best]!)) best = lag;
        lag++;
      }
      if (best > 0) {
        const { position, value } = this.interpolate(best);
        peakLags.push(position);
        peakValues.push(value);
        highest = Math.max(highest, value);
      }
    }
    if (highest <= 0) return { frequency: 0, clarity: 0 };

    let chosen = peakValues.findIndex((value) => value >= PEAK_RATIO * highest);
    chosen = this.fixOctave(chosen);
    return {
      frequency: this.sampleRate / peakLags[chosen]!,
      clarity: Math.min(1, peakValues[chosen]!),
    };
  }

  /**
   * Fondamentale faible (mi2, la2 sur un petit micro) : la demi-période semble presque juste.
   * Le bruit laisse le même résidu à la période simple et double ; un résidu qui s'effondre à la
   * période double prouve que la vraie période est la double.
   */
  private fixOctave(chosen: number): number {
    const residual = 1 - this.peakValues[chosen]!;
    if (residual < OCTAVE_RESIDUAL) return chosen;
    const target = 2 * this.peakLags[chosen]!;
    for (let i = chosen + 1; i < this.peakLags.length; i++) {
      if (Math.abs(this.peakLags[i]! - target) > 0.04 * target) continue;
      const doubled = Math.max(0, 1 - this.peakValues[i]!);
      if (doubled * OCTAVE_RESIDUAL_RATIO < residual) return i;
    }
    return chosen;
  }

  private computeNsdf(window: Float64Array): void {
    const { re, im, fft, nsdf, windowSize } = this;
    let mean = 0;
    for (let i = 0; i < windowSize; i++) mean += window[i]!;
    mean /= windowSize;
    re.fill(0);
    im.fill(0);
    let energy = 0;
    for (let i = 0; i < windowSize; i++) {
      const x = window[i]! - mean;
      re[i] = x;
      energy += x * x;
    }
    if (energy < 1e-12) {
      nsdf.fill(0);
      return;
    }
    fft.transform(re, im);
    for (let i = 0; i < fft.size; i++) {
      re[i] = re[i]! * re[i]! + im[i]! * im[i]!;
      im[i] = 0;
    }
    // Spectre de puissance réel et pair : la transformée directe vaut l'inverse, au facteur près.
    fft.transform(re, im);
    let norm = 2 * energy;
    for (let lag = 0; lag < nsdf.length; lag++) {
      if (lag > 0) {
        const head = window[lag - 1]! - mean;
        const tail = window[windowSize - lag]! - mean;
        norm -= head * head + tail * tail;
      }
      nsdf[lag] = norm > 1e-12 ? (2 * re[lag]!) / fft.size / norm : 0;
    }
  }

  private interpolate(lag: number): { position: number; value: number } {
    const left = this.nsdf[lag - 1]!;
    const middle = this.nsdf[lag]!;
    const right = this.nsdf[lag + 1]!;
    const curve = left - 2 * middle + right;
    if (curve >= 0) return { position: lag, value: middle };
    const shift = (0.5 * (left - right)) / curve;
    return { position: lag + shift, value: middle - 0.25 * (left - right) * shift };
  }
}
