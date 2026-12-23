import { Fft } from './fft';

/** Comparaison avec le spectre d'il y a 3 pas (16 ms). */
const LAG = 3;
/** Le flux est rapporté au plus fort spectre des 250 dernières millisecondes. */
const MEMORY = 46;

/**
 * Nouveauté du spectre, de 0 (son qui continue) à 1 (son qui surgit du silence).
 * Contrairement au niveau, elle distingue une attaque du battement de notes qui résonnent.
 * Indépendante du volume.
 */
export class SpectralFlux {
  private readonly fft: Fft;
  private readonly re: Float64Array;
  private readonly im: Float64Array;
  private readonly hann: Float64Array;
  private readonly spectra: Float64Array[];
  private readonly totals = new Float64Array(MEMORY);
  private count = 0;

  constructor(readonly windowSize: number) {
    this.fft = new Fft(windowSize);
    this.re = new Float64Array(windowSize);
    this.im = new Float64Array(windowSize);
    this.hann = new Float64Array(windowSize);
    for (let i = 0; i < windowSize; i++) {
      this.hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / windowSize);
    }
    this.spectra = Array.from({ length: LAG + 1 }, () => new Float64Array(windowSize / 4));
  }

  next(window: Float64Array): number {
    const { re, im, hann, windowSize } = this;
    for (let i = 0; i < windowSize; i++) re[i] = window[i]! * hann[i]!;
    im.fill(0);
    this.fft.transform(re, im);
    const current = this.spectra[this.count % (LAG + 1)]!;
    // L'emplacement suivant du tableau circulaire est le plus ancien spectre.
    const past = this.spectra[(this.count + 1) % (LAG + 1)]!;
    let total = 0;
    let added = 0;
    for (let k = 1; k < current.length - 1; k++) {
      // Racine de l'amplitude : les harmoniques faibles comptent aussi.
      current[k] = (re[k]! * re[k]! + im[k]! * im[k]!) ** 0.25;
      total += current[k]!;
      // Maximum des voisins : une hauteur qui bouge un peu n'est pas une nouveauté.
      added += Math.max(0, current[k]! - Math.max(past[k - 1]!, past[k]!, past[k + 1]!));
    }
    this.totals[this.count % MEMORY] = total;
    this.count++;
    const highest = this.totals.reduce((a, b) => Math.max(a, b), 0);
    return this.count > LAG && highest > 0 ? added / highest : 0;
  }
}
