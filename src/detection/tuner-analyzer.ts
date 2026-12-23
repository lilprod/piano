import type { TunerReading } from '../contracts';
import { Decimator } from './decimator';
import { Fft } from './fft';
import { clamp01, frequencyToMidi } from './pitch';
import { MAX_FREQUENCY, MIN_FREQUENCY, PitchDetector } from './pitch-detector';

/** Une lecture tous les 512 échantillons réduits, soit environ 23 par seconde. */
const HOP = 512;
const LONG_WINDOW = 4096;
/** Fenêtre utilisée juste après l'attaque, quand la longue contiendrait encore l'ancien son. */
const SHORT_WINDOW = 2048;
const COARSE_WINDOW = 1024;
/** Hausse d'énergie, d'une lecture à l'autre, qui signale une corde qu'on vient de jouer. */
const ATTACK_RATIO = 4;
const MIN_RMS = 6e-4;
const MIN_CLARITY = 0.8;
const MAX_PARTIALS = 8;
const SMOOTHING = 5;
/** Lectures muettes avant d'afficher « rien ». */
const PATIENCE = 4;

/**
 * Accordeur : hauteur approchée par MPM, puis affinée sur les harmoniques d'un spectre long.
 * L'ajustement tient compte de la raideur des cordes, qui décale les harmoniques vers l'aigu.
 * Pur, comme `NoteTracker`.
 */
export class TunerAnalyzer {
  private readonly decimator: Decimator;
  private readonly rate: number;
  private readonly detector: PitchDetector;
  private readonly fft = new Fft(2 * LONG_WINDOW);
  private readonly re = new Float64Array(2 * LONG_WINDOW);
  private readonly im = new Float64Array(2 * LONG_WINDOW);
  private readonly hann = new Float64Array(LONG_WINDOW);
  private readonly ring = new Float64Array(LONG_WINDOW);
  private readonly coarse = new Float64Array(COARSE_WINDOW);
  private samples = 0;
  private attackSample = 0;
  private hopEnergy = 0;
  /** Attaque de la note en cours de lecture. */
  private lockedAttack = -1;
  private recent: number[] = [];
  private misses = PATIENCE;

  constructor(sampleRate: number) {
    this.decimator = new Decimator(Math.max(1, Math.round(sampleRate / 12000)));
    this.rate = sampleRate / this.decimator.factor;
    this.detector = new PitchDetector(this.rate, COARSE_WINDOW);
    for (let i = 0; i < LONG_WINDOW; i++) {
      this.hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / LONG_WINDOW);
    }
  }

  /** Lectures produites pendant ce bloc ; null signale une seule fois le retour au silence. */
  process(block: Float32Array): (TunerReading | null)[] {
    const readings: (TunerReading | null)[] = [];
    for (let i = 0; i < block.length; i++) {
      if (!this.decimator.push(block[i]!)) continue;
      this.ring[this.samples % LONG_WINDOW] = this.decimator.value;
      this.samples++;
      if (this.samples % HOP !== 0) continue;
      const reading = this.analyse();
      if (reading) {
        this.misses = 0;
        readings.push(reading);
      } else if (++this.misses === PATIENCE) {
        this.recent = [];
        readings.push(null);
      }
    }
    return readings;
  }

  private analyse(): TunerReading | null {
    let energy = 0;
    for (let i = 0; i < COARSE_WINDOW; i++) {
      const at = (this.samples - COARSE_WINDOW + i + LONG_WINDOW) % LONG_WINDOW;
      const x = this.ring[at]!;
      this.coarse[i] = x;
      energy += x * x;
    }
    let hopEnergy = 0;
    for (let i = COARSE_WINDOW - HOP; i < COARSE_WINDOW; i++) hopEnergy += this.coarse[i]! ** 2;
    if (hopEnergy > ATTACK_RATIO * this.hopEnergy) this.attackSample = this.samples;
    this.hopEnergy = hopEnergy;
    if (this.samples - this.attackSample < SHORT_WINDOW) return null;
    if (Math.sqrt(energy / COARSE_WINDOW) < MIN_RMS) return null;
    const { frequency, clarity } = this.detector.detect(this.coarse);
    if (clarity < MIN_CLARITY || frequency < MIN_FREQUENCY || frequency > MAX_FREQUENCY) {
      return null;
    }
    const pitch = frequencyToMidi(this.refine(frequency));

    const jump = this.recent.length > 0 ? Math.abs(pitch - this.recent.at(-1)!) : 0;
    if (jump > 0.7) {
      // Sans nouvelle attaque, un saut d'octave vient d'une harmonique qui domine un instant.
      const sameNote = this.lockedAttack === this.attackSample;
      if (sameNote && Math.abs(jump - 12 * Math.round(jump / 12)) < 0.5) return null;
      this.recent = [];
    }
    this.lockedAttack = this.attackSample;
    this.recent.push(pitch);
    if (this.recent.length > SMOOTHING) this.recent.shift();
    const sorted = [...this.recent].sort((a, b) => a - b);
    const smooth = (sorted[(sorted.length - 1) >> 1]! + sorted[sorted.length >> 1]!) / 2;
    const midi = Math.round(smooth);
    return {
      midi,
      cents: Math.min(50, Math.max(-50, 100 * (smooth - midi))),
      confidence:
        clamp01((clarity - 0.6) / 0.35) * Math.min(1, 0.6 + 0.2 * (this.recent.length - 1)),
    };
  }

  /** Fréquence de la première harmonique, par ajustement de f(n)² = n²·(a + b·n²). */
  private refine(approximate: number): number {
    const { re, im, fft, hann, ring } = this;
    re.fill(0);
    im.fill(0);
    const length = this.samples - this.attackSample < LONG_WINDOW ? SHORT_WINDOW : LONG_WINDOW;
    const stride = LONG_WINDOW / length;
    for (let i = 0; i < length; i++) {
      re[i] = ring[(this.samples - length + i + LONG_WINDOW) % LONG_WINDOW]! * hann[i * stride]!;
    }
    fft.transform(re, im);
    const binWidth = this.rate / fft.size;
    const power = (bin: number) => re[bin]! ** 2 + im[bin]! ** 2;

    const partials: { n: number; frequency: number; power: number }[] = [];
    let strongest = 0;
    for (let n = 1; n <= MAX_PARTIALS; n++) {
      const expected = n * approximate;
      if (expected > 0.42 * this.rate) break;
      const reach = Math.max(4 * binWidth, 0.03 * expected);
      const from = Math.max(1, Math.floor((expected - reach) / binWidth));
      const to = Math.ceil((expected + reach) / binWidth);
      let best = from;
      for (let bin = from; bin <= to; bin++) if (power(bin) > power(best)) best = bin;
      if (best === from || best === to) continue;
      const left = Math.log(power(best - 1) + 1e-30);
      const middle = Math.log(power(best) + 1e-30);
      const right = Math.log(power(best + 1) + 1e-30);
      const shift = (0.5 * (left - right)) / (left - 2 * middle + right);
      const frequency = (best + shift) * binWidth;
      partials.push({ n, frequency, power: power(best) });
      strongest = Math.max(strongest, power(best));
    }

    const kept = partials.filter((partial) => partial.power > 1e-3 * strongest);
    if (kept.length === 0) return approximate;
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let t0 = 0;
    let t1 = 0;
    for (const { n, frequency, power: p } of kept) {
      const weight = Math.sqrt(p / strongest) * n * n;
      const x = n * n;
      const y = (frequency / n) ** 2;
      s0 += weight;
      s1 += weight * x;
      s2 += weight * x * x;
      t0 += weight * y;
      t1 += weight * x * y;
    }
    const mean = t0 / s0;
    const determinant = s0 * s2 - s1 * s1;
    if (kept.length < 3 || determinant <= 0) {
      const first = kept.find(({ n }) => n === 1);
      return first ? first.frequency : Math.sqrt(mean);
    }
    // Une corde ne peut être que raide : pente positive, et bornée à une valeur plausible.
    const slope = Math.min(5e-3 * mean, Math.max(0, (s0 * t1 - s1 * t0) / determinant));
    return Math.sqrt((t0 - slope * s1) / s0 + slope);
  }
}
