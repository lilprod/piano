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
const OCTAVE_RESIDUAL = 0.03;
/** Le résidu à la période double doit être au moins ce nombre de fois plus faible. */
const OCTAVE_RESIDUAL_RATIO = 2.5;
/** Une fondamentale faible est un défaut du grave : au-dessus, la correction ferait des erreurs. */
const OCTAVE_CHECK_BELOW = 500;

const WINDOW_COMPENSATION = 0.6;

/** Méthode MPM (McLeod) : autocorrélation normalisée, calculée par FFT. */
export class PitchDetector {
  private readonly fft: Fft;
  private readonly re: Float64Array;
  private readonly im: Float64Array;
  private readonly nsdf: Float64Array;
  private readonly maxLag: number;
  private readonly hann: Float64Array;
  /** Autocorrélation de la fenêtre de Hann, pour compenser son effet. */
  private readonly hannLag: Float64Array;
  private readonly reference: Float64Array;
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
    this.reference = new Float64Array(size);
    this.hann = new Float64Array(windowSize);
    for (let i = 0; i < windowSize; i++) {
      this.hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / windowSize);
    }
    this.hannLag = new Float64Array(this.maxLag + 1);
    for (let lag = 0; lag <= this.maxLag; lag++) {
      let sum = 0;
      for (let i = 0; i + lag < windowSize; i++) sum += this.hann[i]! * this.hann[i + lag]!;
      this.hannLag[lag] = sum;
    }
  }

  /** `window` contient `windowSize` échantillons ; il n'est pas modifié. */
  detect(window: Float64Array): PitchEstimate {
    this.computeNsdf(window);
    return this.pick();
  }

  /**
   * Mémorise le son qui résonnait avant une attaque, pour `detectAboveReference`.
   * `gain` (en puissance) tient compte de son extinction déjà commencée.
   */
  setReference(window: Float64Array, gain = 1): void {
    this.powerSpectrum(window);
    for (let i = 0; i < this.reference.length; i++) this.reference[i] = gain * this.re[i]!;
  }

  /**
   * Hauteur de ce qui s'est ajouté depuis la référence : les notes qui résonnaient déjà sont
   * soustraites du spectre. `share` est la part d'énergie nouvelle, de 0 à 1.
   */
  detectAboveReference(window: Float64Array): PitchEstimate & { share: number } {
    this.powerSpectrum(window);
    const { re, im, fft, nsdf, reference, hannLag } = this;
    let total = 0;
    let added = 0;
    for (let i = 0; i < fft.size; i++) {
      total += re[i]!;
      re[i] = Math.max(0, re[i]! - reference[i]!);
      added += re[i]!;
      im[i] = 0;
    }
    if (added <= 1e-12) return { frequency: 0, clarity: 0, share: 0 };
    fft.transform(re, im);
    for (let lag = 0; lag < nsdf.length; lag++) {
      // Compensation partielle : complète, elle gonflerait les longues périodes (sous-octaves).
      nsdf[lag] = (re[lag]! / re[0]!) * (hannLag[0]! / hannLag[lag]!) ** WINDOW_COMPENSATION;
    }
    return { ...this.pick(), share: added / total };
  }

  private powerSpectrum(window: Float64Array): void {
    const { re, im, fft, hann, windowSize } = this;
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < windowSize; i++) re[i] = window[i]! * hann[i]!;
    fft.transform(re, im);
    for (let i = 0; i < fft.size; i++) re[i] = re[i]! * re[i]! + im[i]! * im[i]!;
  }

  /** Premier pic assez haut de `nsdf`. */
  private pick(): PitchEstimate {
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
    const target = 2 * this.peakLags[chosen]!;
    const high = 2 * this.sampleRate > OCTAVE_CHECK_BELOW * target;
    if (high || residual < OCTAVE_RESIDUAL) return chosen;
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

/** Amplitude du signal à une fréquence, avec une petite tolérance de justesse. */
function amplitudeAt(window: Float64Array, radians: number): number {
  let best = 0;
  for (const detune of [0.985, 1, 1.015]) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < window.length; i++) {
      const x = window[i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / window.length));
      re += x * Math.cos(radians * detune * i);
      im += x * Math.sin(radians * detune * i);
    }
    best = Math.max(best, Math.hypot(re, im));
  }
  return best;
}

/**
 * Un accord peut sonner comme les harmoniques d'une basse que personne ne joue : sol-do-mi vaut
 * 3, 4 et 5 fois un do grave. Cette note fantôme n'a ni ses deux premières harmoniques, ni la 7e,
 * la 11e ou la 13e, qu'aucune note de l'accord ne peut fournir.
 * « doubtful » : base faible, comme dans un accord ou sur un micro qui coupe les graves.
 */
export function checkNote(
  window: Float64Array,
  frequency: number,
  sampleRate: number,
): 'real' | 'doubtful' | 'phantom' {
  const partial = (n: number) =>
    n * frequency < 0.45 * sampleRate
      ? amplitudeAt(window, (2 * Math.PI * n * frequency) / sampleRate)
      : 0;
  const middle = [3, 4, 5, 6].map(partial);
  const base = Math.max(partial(1), partial(2)) / Math.max(...middle, 1e-12);
  if (base > 0.8) return 'real';
  const others = Math.max(partial(7), partial(11), partial(13));
  const average = middle.reduce((sum, x) => sum + x, 0) / middle.length;
  return base < 0.35 && others < 0.15 * average ? 'phantom' : 'doubtful';
}
