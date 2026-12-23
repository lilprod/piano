/**
 * Signaux de test : cordes synthétiques reproductibles. Sert aux tests seulement.
 * Ces signaux sont plus simples qu'un vrai instrument capté dans une vraie pièce.
 */
import { midiToFrequency } from '../pitch';

export type Timbre =
  /** Marteau : fondamentale faible dans le grave, cordes légèrement désaccordées entre elles. */
  | 'piano'
  /** Corde pincée : certaines harmoniques manquent selon le point d'attaque. */
  | 'guitar'
  /** Guitare captée par un petit micro qui coupe les graves (24 dB par octave sous 200 Hz). */
  | 'guitar-phone';

export interface NoteOptions {
  sampleRate: number;
  midi: number;
  timbre: Timbre;
  /** Durée totale, en secondes. */
  duration: number;
  /** Écart à la note juste. */
  cents?: number;
  /** Valeur crête approximative, de 0 à 1. */
  amplitude?: number;
  /** Étouffement (touche relâchée), en secondes après l'attaque. */
  releaseAt?: number;
  /** Coefficient B des cordes raides ; par défaut, valeur plausible pour l'instrument. */
  inharmonicity?: number;
  seed?: number;
}

/** Générateur pseudo-aléatoire uniforme (mulberry32), pour des tests reproductibles. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(random: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

/** B croît avec la hauteur : environ 2e-4 à mi2 et 2e-3 à do6 au piano, moins à la guitare. */
export function defaultInharmonicity(timbre: Timbre, midi: number): number {
  return timbre === 'piano' ? 2e-4 * 10 ** ((midi - 40) / 44) : 6e-5 * 4 ** ((midi - 40) / 44);
}

/** La première harmonique tombe exactement sur la fréquence demandée. */
export function synthNote(options: NoteOptions): Float32Array {
  const { sampleRate, midi, timbre, duration } = options;
  const random = createRandom((options.seed ?? 1) * 7919 + midi);
  const f0 = midiToFrequency(midi + (options.cents ?? 0) / 100);
  const b = options.inharmonicity ?? defaultInharmonicity(timbre, midi);
  const length = Math.round(duration * sampleRate);
  const output = new Float32Array(length);
  const low = Math.max(0, (60 - midi) / 20);
  const pluck = 0.12 + 0.2 * random();
  const attack = timbre === 'piano' ? 0.004 + 0.006 * random() : 0.001 + 0.002 * random();
  const baseDecay = (timbre === 'piano' ? 1.6 : 1.1) * 2 ** ((52 - midi) / 24);
  const strings = timbre === 'piano' ? 2 : 1;

  for (let n = 1; n <= 24; n++) {
    const frequency = n * f0 * Math.sqrt((1 + b * n * n) / (1 + b));
    if (frequency > Math.min(9000, 0.45 * sampleRate)) break;
    let level: number;
    if (timbre === 'piano') {
      level = 1 / n ** (1.2 + 0.8 * (1 - Math.min(1, low)));
      if (n === 1) level *= 1 - 0.75 * Math.min(1, low);
    } else {
      level = Math.abs(Math.sin(Math.PI * n * pluck)) / n ** 1.3;
    }
    if (timbre === 'guitar-phone') level *= 1 / (1 + (200 / frequency) ** 4);
    level *= 0.7 + 0.6 * random();
    const decay = baseDecay / (1 + 0.25 * (n - 1));
    for (let s = 0; s < strings; s++) {
      const spread = strings > 1 ? (s - 0.5) * 0.8 : 0;
      const omega = (2 * Math.PI * frequency * 2 ** (spread / 1200)) / sampleRate;
      const phase = 2 * Math.PI * random();
      const gain = level / strings;
      const fall = Math.exp(-1 / (decay * sampleRate));
      let envelope = gain;
      // Oscillateur par rotation : bien plus rapide que Math.sin à chaque échantillon.
      let x = Math.cos(phase);
      let y = Math.sin(phase);
      const c = Math.cos(omega);
      const d = Math.sin(omega);
      for (let i = 0; i < length; i++) {
        output[i]! += envelope * y;
        envelope *= fall;
        const next = x * c - y * d;
        y = x * d + y * c;
        x = next;
      }
    }
  }

  // Bruit du marteau ou du médiator, puis enveloppe d'attaque et étouffement.
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(output[i]!));
  const release = options.releaseAt ?? Infinity;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    if (t < 0.03) output[i]! += 0.12 * peak * gaussian(random) * Math.exp(-t / 0.005);
    if (t < attack) output[i]! *= 0.5 - 0.5 * Math.cos((Math.PI * t) / attack);
    if (t > release) output[i]! *= Math.exp(-(t - release) / 0.03);
  }
  const gain = (options.amplitude ?? 0.3) / (peak || 1);
  for (let i = 0; i < length; i++) output[i]! *= gain;
  return output;
}

/** Additionne des sons placés dans le temps. */
export function mix(
  sampleRate: number,
  duration: number,
  parts: { at: number; signal: Float32Array }[],
): Float32Array {
  const output = new Float32Array(Math.round(duration * sampleRate));
  for (const { at, signal } of parts) {
    const start = Math.round(at * sampleRate);
    const end = Math.min(output.length, start + signal.length);
    for (let i = start; i < end; i++) output[i]! += signal[i - start]!;
  }
  return output;
}

export type NoiseColor = 'white' | 'pink';

export function noise(
  length: number,
  rms: number,
  color: NoiseColor = 'white',
  seed = 1,
): Float32Array {
  const random = createRandom(seed);
  const output = new Float32Array(length);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let energy = 0;
  for (let i = 0; i < length; i++) {
    const white = gaussian(random);
    let value = white;
    if (color === 'pink') {
      // Filtre de Paul Kellet, version économique.
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      value = b0 + b1 + b2 + white * 0.1848;
    }
    output[i] = value;
    energy += value * value;
  }
  const gain = rms / Math.sqrt(energy / Math.max(1, length));
  for (let i = 0; i < length; i++) output[i]! *= gain;
  return output;
}

export function rms(signal: Float32Array, from = 0, to = signal.length): number {
  let energy = 0;
  for (let i = from; i < to; i++) energy += signal[i]! ** 2;
  return Math.sqrt(energy / Math.max(1, to - from));
}

/** Ajoute un bruit `snrDb` décibels sous le niveau `reference` (valeur efficace). */
export function addNoise(
  signal: Float32Array,
  reference: number,
  snrDb: number,
  color: NoiseColor = 'white',
  seed = 1,
): Float32Array {
  const added = noise(signal.length, reference * 10 ** (-snrDb / 20), color, seed);
  return signal.map((value, i) => value + added[i]!);
}
