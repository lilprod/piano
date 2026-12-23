import { Decimator } from './decimator';
import { clamp01, frequencyToMidi } from './pitch';
import { MAX_FREQUENCY, MIN_FREQUENCY, PitchDetector } from './pitch-detector';

export interface TrackedNote {
  type: 'on' | 'off';
  midi: number;
  /** Même horloge que `blockTime`, latence non corrigée. */
  time: number;
  velocity: number;
  confidence: number;
}

const SILENCE_DB = -100;
/** Sous ce niveau (dB pleine échelle), rien n'est analysé. */
const MIN_LEVEL_DB = -65;
/** Marge au-dessus du bruit de fond, pour commencer puis pour garder une note. */
const START_ABOVE_NOISE_DB = 8;
const KEEP_ABOVE_NOISE_DB = 4;
/** Hausse de niveau qui signale une attaque : bande entière, puis bande aiguë. */
const RISE_DB = 4.5;
const BAND_RISE_DB = 8;
/** Une attaque plus forte de cette valeur remplace une attaque encore à l'étude. */
const REANCHOR_DB = 6;

/** Moyenne des niveaux : 5 tranches de 2,7 ms, environ une période de mi2. */
const LEVEL_SLICES = 5;
const BASELINE_SLICES = 8;
const HISTORY = 64;

/** Écart maximal pour dire que deux mesures donnent la même note, en demi-tons. */
const SAME_NOTE = 0.6;
const DECISION_FRAMES = 3;
const MAX_PENDING_FRAMES = 12;
const CHANGE_FRAMES = 6;
/** Intervalles des harmoniques : un saut de cette taille sans attaque vient de la résonance. */
const HARMONIC_INTERVALS = new Set([12, 19, 24, 28, 31, 34, 36]);

interface PendingAttack {
  sample: number;
  peakDb: number;
  frames: number;
  pitches: number[];
  clarities: number[];
}

interface ActiveNote {
  midi: number;
  peakDb: number;
  /** Dernière analyse où la note était bien entendue. */
  lastHeard: number;
}

/** Filtre du second ordre (formules RBJ, Q = 0,707). */
class Biquad {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private readonly b0: number;
  private readonly b1: number;
  private readonly a1: number;
  private readonly a2: number;

  constructor(kind: 'lowpass' | 'highpass', frequency: number, sampleRate: number) {
    const omega = (2 * Math.PI * frequency) / sampleRate;
    const cos = Math.cos(omega);
    const alpha = Math.sin(omega) * Math.SQRT1_2;
    const a0 = 1 + alpha;
    this.b0 = (kind === 'lowpass' ? 1 - cos : 1 + cos) / 2 / a0;
    this.b1 = (kind === 'lowpass' ? 1 - cos : -(1 + cos)) / a0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  process(x: number): number {
    const y =
      this.b0 * (x + this.x2) + this.b1 * this.x1 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

function toDb(power: number): number {
  return power > 1e-10 ? 10 * Math.log10(power) : SILENCE_DB;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1]!;
}

/**
 * Transforme un flux audio mono en notes seules : une attaque donne un « on », puis un « off ».
 * Pur : aucune horloge ni API du navigateur, le temps est fourni avec chaque bloc.
 *
 * L'attaque est datée par la hausse de niveau ; la hauteur est mesurée juste après, sur des
 * fenêtres qui ne contiennent que la nouvelle note. Le « on » sort donc plus tard que
 * l'attaque, mais porte l'instant de l'attaque.
 */
export class NoteTracker {
  private readonly decimator: Decimator;
  private readonly rate: number;
  private readonly detector: PitchDetector;
  private readonly highpass: Biquad;
  private readonly lowpass: Biquad;

  private readonly ring: Float64Array;
  private readonly window: Float64Array;
  /** Nombre d'échantillons réduits reçus depuis le début. */
  private samples = 0;
  private readonly sliceSize: number;
  private readonly hopSize: number;
  private slices = 0;
  private sliceFull = 0;
  private sliceBand = 0;
  private readonly powerFull = new Float64Array(HISTORY);
  private readonly powerBand = new Float64Array(HISTORY);
  private readonly levelFull = new Float64Array(HISTORY).fill(SILENCE_DB);
  private readonly levelBand = new Float64Array(HISTORY).fill(SILENCE_DB);

  private noiseDb: number | null = null;
  private bandNoiseDb = SILENCE_DB;
  private rising = false;
  private quietSlices = 0;
  private pending: PendingAttack | null = null;
  private active: ActiveNote | null = null;
  private change: { midi: number; sample: number; clarities: number[] } | null = null;
  private events: TrackedNote[] = [];
  /** Correspondance entre le compteur d'échantillons et l'horloge de l'appelant. */
  private anchorSample = 0;
  private anchorTime = 0;

  constructor(sampleRate: number) {
    this.decimator = new Decimator(Math.max(1, Math.round(sampleRate / 24000)));
    this.rate = sampleRate / this.decimator.factor;
    let windowSize = 512;
    while (windowSize < 0.04 * this.rate) windowSize *= 2;
    this.detector = new PitchDetector(this.rate, windowSize);
    this.window = new Float64Array(windowSize);
    this.ring = new Float64Array(windowSize);
    this.sliceSize = Math.round(0.0027 * this.rate);
    this.hopSize = 4 * this.sliceSize;
    this.highpass = new Biquad('highpass', 1000, this.rate);
    this.lowpass = new Biquad('lowpass', 4000, this.rate);
  }

  /** `blockTime` est l'instant du premier échantillon du bloc, en secondes. */
  process(block: Float32Array, blockTime: number): TrackedNote[] {
    this.anchorSample = this.samples;
    this.anchorTime = blockTime;
    this.events = [];
    for (let i = 0; i < block.length; i++) {
      if (this.decimator.push(block[i]!)) this.pushSample(this.decimator.value);
    }
    return this.events;
  }

  private pushSample(x: number): void {
    this.ring[this.samples % this.ring.length] = x;
    this.samples++;
    const band = this.lowpass.process(this.highpass.process(x));
    this.sliceFull += x * x;
    this.sliceBand += band * band;
    if (this.samples % this.sliceSize === 0) this.endSlice();
    if (this.samples % this.hopSize === 0) this.analysePitch();
  }

  private endSlice(): void {
    const at = this.slices % HISTORY;
    this.powerFull[at] = this.sliceFull / this.sliceSize;
    this.powerBand[at] = this.sliceBand / this.sliceSize;
    this.sliceFull = 0;
    this.sliceBand = 0;
    let full = 0;
    let band = 0;
    for (let j = 0; j < LEVEL_SLICES; j++) {
      full += this.powerFull[(at - j + HISTORY) % HISTORY]!;
      band += this.powerBand[(at - j + HISTORY) % HISTORY]!;
    }
    const fullDb = toDb(full / LEVEL_SLICES);
    const bandDb = toDb(band / LEVEL_SLICES);
    this.levelFull[at] = fullDb;
    this.levelBand[at] = bandDb;
    this.slices++;
    if (this.slices < LEVEL_SLICES) return;

    if (this.noiseDb === null) {
      this.noiseDb = fullDb;
      this.bandNoiseDb = bandDb;
    }
    this.detectAttack(at, fullDb, bandDb);
    if (!this.pending && !this.active) this.followNoise(fullDb, bandDb);
    this.checkRelease(fullDb);
  }

  private followNoise(fullDb: number, bandDb: number): void {
    // Descend vite, remonte lentement : une note oubliée ne devient pas du bruit de fond.
    const climb = (10 * this.sliceSize) / this.rate;
    const follow = (noise: number, level: number) =>
      level < noise ? noise + 0.1 * (level - noise) : Math.min(level, noise + climb);
    this.noiseDb = follow(this.noiseDb!, fullDb);
    this.bandNoiseDb = follow(this.bandNoiseDb, bandDb);
  }

  private baseline(levels: Float64Array, at: number): number {
    let lowest = Infinity;
    for (let j = LEVEL_SLICES; j < LEVEL_SLICES + BASELINE_SLICES; j++) {
      lowest = Math.min(lowest, levels[(at - j + HISTORY) % HISTORY]!);
    }
    return lowest;
  }

  private detectAttack(at: number, fullDb: number, bandDb: number): void {
    const baseFull = this.baseline(this.levelFull, at);
    const baseBand = this.baseline(this.levelBand, at);
    const loud =
      fullDb > MIN_LEVEL_DB &&
      (fullDb > this.noiseDb! + START_ABOVE_NOISE_DB ||
        bandDb > this.bandNoiseDb + START_ABOVE_NOISE_DB + 4);
    const byFull = fullDb - baseFull > RISE_DB;
    const byBand = bandDb - baseBand > BAND_RISE_DB && bandDb > this.bandNoiseDb + 8;
    const rising = loud && (byFull || byBand);
    if (rising && !this.rising) {
      if (!this.pending || fullDb > this.pending.peakDb + REANCHOR_DB) {
        const slice = byFull
          ? this.findStart(this.powerFull, at, baseFull)
          : this.findStart(this.powerBand, at, baseBand);
        this.pending = {
          sample: slice * this.sliceSize,
          peakDb: fullDb,
          frames: 0,
          pitches: [],
          clarities: [],
        };
        this.change = null;
      }
    }
    this.rising = rising;
    if (this.pending) this.pending.peakDb = Math.max(this.pending.peakDb, fullDb);
  }

  /** Remonte jusqu'à la première tranche nettement au-dessus du niveau d'avant l'attaque. */
  private findStart(powers: Float64Array, at: number, baselineDb: number): number {
    const current = this.slices - 1;
    let peak = 0;
    for (let j = 0; j < LEVEL_SLICES + BASELINE_SLICES; j++) {
      peak = Math.max(peak, powers[(at - j + HISTORY) % HISTORY]!);
    }
    const threshold = Math.max(4 * 10 ** (baselineDb / 10), 0.08 * peak);
    let start = current;
    let gap = 0;
    for (let j = 0; j < LEVEL_SLICES + BASELINE_SLICES && gap <= 2; j++) {
      if (powers[(at - j + HISTORY) % HISTORY]! > threshold) {
        start = current - j;
        gap = 0;
      } else {
        gap++;
      }
    }
    return start;
  }

  private checkRelease(fullDb: number): void {
    if (!this.active || this.pending) return;
    const silent = fullDb < Math.max(this.noiseDb! + KEEP_ABOVE_NOISE_DB, MIN_LEVEL_DB);
    this.quietSlices = silent || fullDb < this.active.peakDb - 40 ? this.quietSlices + 1 : 0;
    const unheard = this.samples - this.active.lastHeard > 0.12 * this.rate;
    if (this.quietSlices >= 8 || unheard) this.release(this.samples);
  }

  private analysePitch(): void {
    if (!this.pending && !this.active) return;
    const size = this.window.length;
    // Tant que la fenêtre déborde avant l'attaque, elle mélange deux sons.
    if (this.pending && this.samples - size < this.pending.sample + 0.004 * this.rate) return;
    for (let i = 0; i < size; i++) this.window[i] = this.ring[(this.samples + i) % size]!;
    const { frequency, clarity } = this.detector.detect(this.window);
    const valid = frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY;
    const pitch = valid ? frequencyToMidi(frequency) : NaN;
    if (this.pending) this.decide(this.pending, pitch, clarity);
    else if (this.active) this.follow(this.active, pitch, clarity);
  }

  private decide(pending: PendingAttack, pitch: number, clarity: number): void {
    pending.frames++;
    if (clarity > 0.6 && !Number.isNaN(pitch)) {
      pending.pitches.push(pitch);
      pending.clarities.push(clarity);
    }
    const last = pending.pitches.slice(-DECISION_FRAMES);
    const steady =
      last.length === DECISION_FRAMES &&
      Math.max(...last) - Math.min(...last) < SAME_NOTE &&
      Math.min(...pending.clarities.slice(-DECISION_FRAMES)) > 0.8;
    if (!steady && pending.frames < MAX_PENDING_FRAMES) return;

    this.pending = null;
    if (pending.pitches.length < DECISION_FRAMES) return;
    const middle = median(steady ? last : pending.pitches);
    const agreeing = pending.clarities.filter(
      (_, i) => Math.abs(pending.pitches[i]! - middle) < SAME_NOTE,
    );
    const share = steady ? 1 : agreeing.length / pending.frames;
    if (share < 0.5) return;
    this.begin(Math.round(middle), pending.sample, pending.peakDb, median(agreeing), share);
  }

  private follow(active: ActiveNote, pitch: number, clarity: number): void {
    const distance = Math.abs(pitch - active.midi);
    const harmonic = HARMONIC_INTERVALS.has(Math.round(distance));
    if (clarity > 0.6 && (distance < 0.8 || harmonic)) {
      active.lastHeard = this.samples;
      this.change = null;
      return;
    }
    if (Number.isNaN(pitch) || clarity < 0.85) {
      this.change = null;
      return;
    }
    // Nouvelle hauteur sans attaque nette : note liée, ou jouée doucement sur une résonance.
    if (!this.change || Math.abs(pitch - this.change.midi) > SAME_NOTE) {
      const start = this.samples - this.window.length / 2;
      this.change = { midi: pitch, sample: start, clarities: [clarity] };
      return;
    }
    this.change.clarities.push(clarity);
    if (this.change.clarities.length < CHANGE_FRAMES) return;
    const { midi, sample, clarities } = this.change;
    const level = this.levelFull[(this.slices - 1) % HISTORY]!;
    this.begin(Math.round(midi), sample, level, median(clarities), 1);
  }

  private begin(
    midi: number,
    sample: number,
    peakDb: number,
    clarity: number,
    share: number,
  ): void {
    if (this.active) this.release(sample);
    this.active = { midi, peakDb, lastHeard: this.samples };
    this.change = null;
    this.quietSlices = 0;
    this.events.push({
      type: 'on',
      midi,
      time: this.timeOf(sample),
      velocity: Math.max(0.05, clamp01((peakDb + 60) / 50)),
      // 0,81 de périodicité donne 0,6 : en dessous, le moteur ignore la note.
      confidence: clamp01((clarity - 0.6) / 0.35) * share,
    });
  }

  private release(sample: number): void {
    if (!this.active) return;
    this.events.push({
      type: 'off',
      midi: this.active.midi,
      time: this.timeOf(sample),
      velocity: 0,
      confidence: 1,
    });
    this.active = null;
    this.quietSlices = 0;
    this.change = null;
  }

  private timeOf(sample: number): number {
    return this.anchorTime + (sample - this.anchorSample) / this.rate;
  }
}
