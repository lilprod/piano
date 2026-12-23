import type { ChordName } from '../contracts';
import { Fft } from './fft';
import { clamp01, midiToFrequency } from './pitch';

/** Classes de hauteur (0 = do) : fondamentale, tierce, quinte. */
export const CHORD_TONES: Record<ChordName, readonly [number, number, number]> = {
  C: [0, 4, 7],
  F: [5, 9, 0],
  G: [7, 11, 2],
  D: [2, 6, 9],
  Em: [4, 7, 11],
  Am: [9, 0, 4],
  Dm: [2, 5, 9],
};
const NAMES = Object.keys(CHORD_TONES) as ChordName[];

export interface ChordEstimate {
  name: ChordName;
  confidence: number;
}

interface NoteTemplate {
  pitchClass: number;
  bands: Int32Array;
  weights: Float64Array;
  sum: number;
}

/** Notes cherchées : du mi grave de la guitare au si aigu du piano. */
const LOWEST = 40;
const HIGHEST = 83;
const PARTIALS = 12;
const PARTIAL_DECAY = 0.8;
/** Un petit micro coupe les graves : modèle de note sans fondamentale, en dessous de sol3. */
const THIN_BELOW = 56;
const THIN_CUTOFF = 200;
/** Raideur moyenne des cordes : elle décale un peu les harmoniques vers l'aigu. */
const STIFFNESS = 1.5e-4;
const MAX_FREQUENCY = 2600;
const ITERATIONS = 40;
/** Part minimale de chacune des trois notes de l'accord : en dessous, l'accord est incomplet. */
const MIN_TONE = 0.1;
/** Part du son expliquée par l'accord : valeurs qui donnent une confiance de 0 et de 1. */
const NO_CHORD = 0.3;
const SURE_CHORD = 0.7;
/** Part d'une note étrangère : tolérée jusqu'à la première valeur, éliminatoire à la seconde. */
const FOREIGN_TOLERATED = 0.12;
const FOREIGN_EXCLUDED = 0.18;
/** Ce qui reste du son précédent, une fois l'accord joué. */
const REMAINING = 0.8;
/**
 * Part d'une note due à l'attaque pour la dire jouée. Plus exigeant quand une note seule a déjà été
 * entendue : les autres ne font alors, le plus souvent, que résonner.
 */
const NEW_TONE = 0.1;
const NEW_TONE_AFTER_NOTE = 0.45;
/** Part de tout le son due à l'attaque : en dessous, rien n'a vraiment été joué. */
const MIN_ATTACK = 0.2;
/** Part de tout le son, résonances comprises, que l'accord doit représenter. */
const MIN_PRESENCE = 0.5;

/** Réponse de la fenêtre de Hann à `x` canaux du centre d'une harmonique. */
function hannLobe(x: number): number {
  const d = Math.abs(x);
  if (d >= 2) return 0;
  if (d < 1e-6) return 1;
  if (Math.abs(d - 1) < 1e-6) return 0.5;
  return Math.abs(Math.sin(Math.PI * d) / (Math.PI * d) / (1 - d * d));
}

/**
 * Reconnaît un accord du catalogue. Le spectre est expliqué comme une somme de notes complètes,
 * avec leurs harmoniques : une note seule, dont les harmoniques dessinent un accord majeur, ne
 * passe donc pas pour un accord.
 */
export class ChordDetector {
  private readonly fft: Fft;
  private readonly re: Float64Array;
  private readonly im: Float64Array;
  private readonly hann: Float64Array;
  /** Canaux du spectre regroupés : fins dans le grave, environ un quart de demi-ton au-dessus. */
  private readonly bands: { from: number; to: number }[] = [];
  private readonly observed: Float64Array;
  private readonly explained: Float64Array;
  private readonly activations: Float64Array;
  /** Modèles de notes : bandes touchées et poids. */
  private readonly templates: NoteTemplate[] = [];

  constructor(
    sampleRate: number,
    readonly windowSize: number,
  ) {
    this.fft = new Fft(2 * windowSize);
    this.re = new Float64Array(2 * windowSize);
    this.im = new Float64Array(2 * windowSize);
    this.hann = new Float64Array(windowSize);
    for (let i = 0; i < windowSize; i++) {
      this.hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / windowSize);
    }
    const binWidth = sampleRate / (2 * windowSize);
    let bin = Math.floor(70 / binWidth);
    while (bin * binWidth < MAX_FREQUENCY) {
      const width = Math.max(1, Math.round(bin * 0.0145));
      this.bands.push({ from: bin, to: bin + width });
      bin += width;
    }
    this.observed = new Float64Array(this.bands.length);
    this.explained = new Float64Array(this.bands.length);
    for (let midi = LOWEST; midi <= HIGHEST; midi++) this.addTemplate(midi, binWidth, false);
    for (let midi = LOWEST; midi < THIN_BELOW; midi++) this.addTemplate(midi, binWidth, true);
    this.activations = new Float64Array(this.templates.length);
  }

  private addTemplate(midi: number, binWidth: number, thin: boolean): void {
    const all = new Float64Array(this.bands.length);
    for (let n = 1; n <= PARTIALS; n++) {
      const frequency = n * midiToFrequency(midi) * Math.sqrt(1 + STIFFNESS * (n * n - 1));
      if (frequency > MAX_FREQUENCY) break;
      const level = PARTIAL_DECAY ** (n - 1) / (thin ? 1 + (THIN_CUTOFF / frequency) ** 4 : 1);
      const center = frequency / binWidth;
      this.bands.forEach(({ from, to }, k) => {
        let peak = 0;
        for (let bin = from; bin < to; bin++) peak = Math.max(peak, hannLobe((bin - center) / 2));
        all[k]! += level * peak;
      });
    }
    const touched = [...all.keys()].filter((k) => all[k]! > 0.01);
    const weights = Float64Array.from(touched, (k) => all[k]!);
    this.templates.push({
      pitchClass: midi % 12,
      bands: Int32Array.from(touched),
      weights,
      sum: weights.reduce((a, b) => a + b, 0),
    });
  }

  /** Force de chaque classe de hauteur dans une fenêtre de son. */
  chroma(window: Float64Array): Float64Array<ArrayBuffer> {
    this.observe(window);
    this.explain();
    const chroma = new Float64Array(12);
    this.activations.forEach((activation, i) => {
      chroma[this.templates[i]!.pitchClass]! += activation;
    });
    return chroma;
  }

  private observe(window: Float64Array): void {
    const { re, im, hann, windowSize, observed } = this;
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < windowSize; i++) re[i] = window[i]! * hann[i]!;
    this.fft.transform(re, im);
    this.bands.forEach(({ from, to }, k) => {
      let peak = 0;
      for (let b = from; b < to; b++) peak = Math.max(peak, re[b]! * re[b]! + im[b]! * im[b]!);
      observed[k] = Math.sqrt(peak);
    });
  }

  /** Décomposition en notes, positive (mises à jour multiplicatives). */
  private explain(): void {
    const { observed, explained, activations, templates } = this;
    activations.fill(1);
    for (let step = 0; step < ITERATIONS; step++) {
      explained.fill(1e-12);
      templates.forEach(({ bands, weights }, i) => {
        for (let j = 0; j < bands.length; j++)
          explained[bands[j]!]! += activations[i]! * weights[j]!;
      });
      templates.forEach(({ bands, weights, sum }, i) => {
        let ratio = 0;
        for (let j = 0; j < bands.length; j++) {
          ratio += (weights[j]! * observed[bands[j]!]!) / explained[bands[j]!]!;
        }
        activations[i]! *= ratio / sum;
      });
    }
  }
}

/**
 * Accord du catalogue le plus proche. `before` décrit le son d'avant l'attaque : une note
 * étrangère qui résonnait déjà est pardonnée, et des notes jouées une à une, qui finissent par
 * résonner ensemble, ne sont pas un accord plaqué.
 */
export function matchChord(
  chroma: Float64Array,
  before = new Float64Array(12),
  noteHeard = false,
): ChordEstimate {
  const newTone = noteHeard ? NEW_TONE_AFTER_NOTE : NEW_TONE;
  const fresh = chroma.map((x, pitch) => Math.max(0, x - REMAINING * before[pitch]!));
  const everything = chroma.reduce((sum, x) => sum + x, 0);
  // Le bruit se répartit sur les douze classes : il ne doit pas remplacer une note absente.
  const floor = [...chroma].sort((a, b) => a - b)[5]!;
  let best: ChordEstimate = { name: 'C', confidence: 0 };
  if (fresh.reduce((sum, x) => sum + x, 0) < MIN_ATTACK * everything) return best;
  let highest = 0;
  for (const name of NAMES) {
    const pitches: readonly number[] = CHORD_TONES[name];
    const tones = pitches.map((pitch) => chroma[pitch]!);
    const strangers = fresh.filter((_, pitch) => !pitches.includes(pitch));
    const inside = tones.reduce((sum, x) => sum + x, 0);
    const total = inside + strangers.reduce((sum, x) => sum + x, 0);
    if (inside <= MIN_PRESENCE * everything) continue;
    const complete = clamp01((Math.min(...tones) - floor) / total / MIN_TONE);
    const score = (inside / total) * complete;
    if (score <= highest) continue;
    highest = score;
    const foreign = Math.max(...strangers) / total;
    const purity = (FOREIGN_EXCLUDED - foreign) / (FOREIGN_EXCLUDED - FOREIGN_TOLERATED);
    const played = pitches.filter((pitch) => fresh[pitch]! > newTone * chroma[pitch]!).length;
    const confidence =
      clamp01((score - NO_CHORD) / (SURE_CHORD - NO_CHORD)) *
      clamp01(purity) *
      (played >= 2 ? 1 : 0);
    best = { name, confidence };
  }
  return best;
}
