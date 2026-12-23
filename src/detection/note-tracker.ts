import type { ChordName } from '../contracts';
import { ChordDetector, matchChord, type ChordEstimate } from './chord-detector';
import { Decimator } from './decimator';
import { clamp01, frequencyToMidi, midiToFrequency } from './pitch';
import { MAX_FREQUENCY, MIN_FREQUENCY, checkNote, PitchDetector } from './pitch-detector';
import { SpectralFlux } from './spectral-flux';

export interface TrackedNote {
  type: 'on' | 'off';
  midi: number;
  /** Même horloge que `blockTime`, latence non corrigée. */
  time: number;
  velocity: number;
  confidence: number;
}

export interface TrackedChord {
  type: 'chord';
  name: ChordName;
  /** Attaque de la première corde. */
  time: number;
  confidence: number;
}

export type TrackedEvent = TrackedNote | TrackedChord;

/** En dessous, le moteur ignore un événement du micro (docs/JEU_AUDIO.md). */
const TRUSTED = 0.6;
/** Au-dessus, une note isolée sort sans attendre la recherche d'un accord. */
const CLEAR_NOTE = 0.9;

const SILENCE_DB = -100;
/** Sous ce niveau (dB pleine échelle), rien n'est analysé. */
const MIN_LEVEL_DB = -65;
/** Marges au-dessus du bruit de fond : pour commencer une note, puis pour la garder. */
const START_ABOVE_NOISE_DB = 6;
const KEEP_ABOVE_NOISE_DB = 4;
/** Le bruit de fond suit une hausse lentement : une note tenue ne doit pas y passer. */
const NOISE_CLIMB_DB_PER_SECOND = 3;

/** Nouveauté du spectre qui signale une attaque. */
const ATTACK_FLUX = 0.085;
/** Une attaque nettement plus franche remplace celle qui est à l'étude. */
const STRONGER_ATTACK = 1.3;

/** Niveau moyen sur 5 tranches de 2,7 ms, environ une période de mi2. */
const LEVEL_SLICES = 5;
const HISTORY = 128;

/** Écart maximal pour dire que deux mesures donnent la même note, en demi-tons. */
const SAME_NOTE = 0.6;
const DECISION_FRAMES = 3;
const MAX_PENDING_FRAMES = 12;
/** Note seule : périodicité et stabilité exigées, puis valeurs donnant une confiance de 0 et 1. */
const CLEAN = { steady: 0.8, spread: SAME_NOTE, none: 0.6, full: 0.95 };
/** Sur une résonance, la soustraction abîme la périodicité : on exige une hauteur plus stable. */
const RESONANT = { steady: 0.65, spread: 0.2, none: 0.35, full: 0.8 };
/** Son présent avant l'attaque, au-dessus du bruit : il faut le soustraire. */
const RESONANCE_DB = 6;
/** Part d'énergie nouvelle exigée sur une résonance, et part qui ne laisse aucun doute. */
const MIN_NEW_SHARE = 0.2;
const SURE_NEW_SHARE = 0.4;

/** Changement de hauteur sans attaque : analyses exigées, et périodicité d'une note seule. */
const CHANGE_FRAMES = 6;
const ALONE_CLARITY = 0.96;
const ALONE_FRAMES = 4;
/** Une note peut résonner 5 s, ou jusqu'à ce que le son ait perdu 25 dB. */
const RINGING_SECONDS = 5;
const RINGING_DROP_DB = 25;
/** Un saut d'une harmonique à l'autre, sans attaque, vient de la résonance. */
const HARMONIC_INTERVALS = new Set([12, 19, 24, 28, 31, 34, 36]);

/** Accords : les attaques rapprochées de cette durée forment un seul geste (cordes grattées). */
const STRUM_SECONDS = 0.25;
/** Un accord annoncé absorbe encore ses dernières cordes pendant ce temps après la première. */
const CHORD_TAIL_SECONDS = 0.3;
/** Au-delà, l'accord resté incertain est annoncé tel quel. */
const CHORD_PATIENCE_SECONDS = 0.35;
/** Confiance minimale pour signaler un accord incertain. */
const CHORD_HINT = 0.3;

interface PendingAttack {
  sample: number;
  flux: number;
  peakDb: number;
  /** Un son était présent avant l'attaque ; son spectre sert de référence. */
  resonance: boolean;
  frames: number;
  /** Mesures retenues : hauteur, périodicité, part d'énergie nouvelle. */
  pitches: number[];
  clarities: number[];
  shares: number[];
}

/** Un geste, depuis sa première attaque : note seule, ou accord ? */
interface Gesture {
  sample: number;
  /** Une autre attaque a suivi de près. */
  strummed: boolean;
  /** Une note sûre a déjà été annoncée. */
  noteSent: boolean;
  chord: ChordEstimate | null;
  /** Classes de hauteur qui résonnaient avant l'attaque ; calculé au tour suivant. */
  before: Float64Array<ArrayBuffer> | null;
}

interface ActiveNote {
  midi: number;
  peakDb: number;
  /** Dernière analyse où la note était bien entendue. */
  lastHeard: number;
  /** Analyses consécutives où elle sonnait seule. */
  aloneFrames: number;
}

function toDb(power: number): number {
  return power > 1e-10 ? 10 * Math.log10(power) : SILENCE_DB;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1]!;
}

/**
 * Transforme un flux audio mono en notes seules (un « on » par attaque, puis un « off ») et en
 * accords du catalogue. Une note sûre et isolée sort tout de suite ; l'accord demande 180 ms.
 * Pur : aucune horloge ni API du navigateur, le temps est fourni avec chaque bloc.
 *
 * L'attaque est repérée par la nouveauté du spectre et datée par la hausse de niveau. La hauteur
 * est mesurée juste après, sur des fenêtres qui ne contiennent que la suite. Le « on » sort donc
 * plus tard que l'attaque, mais porte l'instant de l'attaque.
 */
export class NoteTracker {
  private readonly decimator: Decimator;
  private readonly rate: number;
  private readonly flux: SpectralFlux;
  private readonly detector: PitchDetector;
  /** Fenêtre double : elle sépare mieux la nouvelle note de celles qui résonnent. */
  private readonly resonanceDetector: PitchDetector;

  private readonly ring: Float64Array;
  private readonly window: Float64Array;
  private readonly longWindow: Float64Array;
  private readonly chordDetector: ChordDetector;
  private readonly chordWindow: Float64Array;
  /** Nombre d'échantillons réduits reçus depuis le début. */
  private samples = 0;
  private readonly sliceSize: number;
  private slices = 0;
  private sliceEnergy = 0;
  private sliceSteepness = 0;
  private previous = 0;
  private readonly powers = new Float64Array(HISTORY);
  /** Puissance de la dérivée : elle fait ressortir les aigus, donc le choc de l'attaque. */
  private readonly sharpPowers = new Float64Array(HISTORY);

  private levelDb = SILENCE_DB;
  private noiseDb: number | null = null;
  private novel = false;
  private quietSlices = 0;
  private pending: PendingAttack | null = null;
  private active: ActiveNote | null = null;
  private change: { midi: number; sample: number; frames: number } | null = null;
  /** Notes jouées récemment, qui résonnent peut-être encore. */
  private ringing: { midi: number; until: number; peakDb: number }[] = [];
  private gesture: Gesture | null = null;
  /** Début du dernier accord annoncé. */
  private lastChord = -Infinity;
  /** Notes gardées tant que le geste peut encore se révéler être un accord. */
  private held: TrackedNote[] = [];
  /** Note dont le « on » est sorti, mais pas encore le « off ». */
  private announced: number | null = null;
  private events: TrackedEvent[] = [];
  /** Instants des attaques repérées dans le dernier bloc, avec ou sans hauteur (calibration). */
  readonly attacks: number[] = [];
  /** Correspondance entre le compteur d'échantillons et l'horloge de l'appelant. */
  private anchorSample = 0;
  private anchorTime = 0;

  constructor(sampleRate: number) {
    this.decimator = new Decimator(Math.max(1, Math.round(sampleRate / 24000)));
    this.rate = sampleRate / this.decimator.factor;
    let size = 512;
    while (size < 0.04 * this.rate) size *= 2;
    this.flux = new SpectralFlux(size);
    this.detector = new PitchDetector(this.rate, size);
    this.resonanceDetector = new PitchDetector(this.rate, 2 * size);
    this.window = new Float64Array(size);
    this.longWindow = new Float64Array(2 * size);
    this.chordDetector = new ChordDetector(this.rate, 4 * size);
    this.chordWindow = new Float64Array(4 * size);
    this.ring = new Float64Array(8 * size);
    this.sliceSize = Math.round(0.0027 * this.rate);
  }

  /** `blockTime` est l'instant du premier échantillon du bloc, en secondes. */
  process(block: Float32Array, blockTime: number): TrackedEvent[] {
    this.anchorSample = this.samples;
    this.anchorTime = blockTime;
    this.events = [];
    this.attacks.length = 0;
    for (let i = 0; i < block.length; i++) {
      if (this.decimator.push(block[i]!)) this.pushSample(this.decimator.value);
    }
    return this.events;
  }

  private pushSample(x: number): void {
    this.ring[this.samples % this.ring.length] = x;
    this.samples++;
    this.sliceEnergy += x * x;
    this.sliceSteepness += (x - this.previous) ** 2;
    this.previous = x;
    if (this.samples % this.sliceSize !== 0) return;
    this.endSlice();
    if (this.slices % 2 === 0) this.detectAttack();
    // Décalés d'une tranche : les calculs ne tombent pas dans le même bloc audio.
    if (this.slices % 4 === 1) this.analysePitch();
    if (this.slices % 16 === 3) this.analyseChord();
  }

  private endSlice(): void {
    const at = this.slices % HISTORY;
    this.powers[at] = this.sliceEnergy / this.sliceSize;
    this.sharpPowers[at] = this.sliceSteepness / this.sliceSize;
    this.sliceEnergy = 0;
    this.sliceSteepness = 0;
    this.slices++;
    if (this.slices < LEVEL_SLICES) return;

    let power = 0;
    for (let j = 0; j < LEVEL_SLICES; j++) power += this.powers[(at - j + HISTORY) % HISTORY]!;
    this.levelDb = toDb(power / LEVEL_SLICES);
    this.noiseDb ??= this.levelDb;
    if (!this.pending && !this.active) this.followNoise(this.noiseDb);
    this.checkRelease();
    if (this.pending) this.pending.peakDb = Math.max(this.pending.peakDb, this.levelDb);
    if (this.ringing.length > 0) {
      this.ringing = this.ringing.filter(
        (note) => this.levelDb > note.peakDb - RINGING_DROP_DB && note.until > this.samples,
      );
    }
  }

  private followNoise(noiseDb: number): void {
    const climb = (NOISE_CLIMB_DB_PER_SECOND * this.sliceSize) / this.rate;
    this.noiseDb =
      this.levelDb < noiseDb
        ? noiseDb + 0.1 * (this.levelDb - noiseDb)
        : Math.min(this.levelDb, noiseDb + climb);
  }

  private detectAttack(): void {
    this.readWindow(this.window, this.samples);
    const flux = this.flux.next(this.window);
    const loud = this.levelDb > Math.max(MIN_LEVEL_DB, this.noiseDb! + START_ABOVE_NOISE_DB);
    const novel = loud && flux > ATTACK_FLUX;
    const stronger = this.pending && flux > STRONGER_ATTACK * this.pending.flux;
    if (novel && (stronger || (!this.pending && !this.novel))) this.beginAttack(flux, !!stronger);
    this.novel = novel;
  }

  private beginAttack(flux: number, stronger: boolean): void {
    const sample = this.steepestRise();
    this.attacks.push(this.timeOf(sample));
    // Dernières cordes d'un accord déjà reconnu.
    if (sample - this.lastChord < CHORD_TAIL_SECONDS * this.rate) return;
    this.extendGesture(sample, stronger);
    this.pending = {
      sample,
      flux,
      peakDb: this.levelDb,
      resonance: this.captureResonance(sample),
      frames: 0,
      pitches: [],
      clarities: [],
      shares: [],
    };
    this.change = null;
  }

  private extendGesture(sample: number, stronger: boolean): void {
    if (this.gesture && sample - this.gesture.sample > STRUM_SECONDS * this.rate) this.endGesture();
    if (!this.gesture) {
      this.gesture = { sample, strummed: false, noteSent: false, chord: null, before: null };
    } else if (stronger && !this.gesture.noteSent) {
      // La première attaque n'était qu'un bruit de doigt.
      this.gesture.sample = sample;
      this.gesture.before = null;
    } else if (sample - this.gesture.sample > 0.01 * this.rate) {
      this.gesture.strummed = true;
    }
  }

  private analyseChord(): void {
    const { gesture, chordDetector, chordWindow } = this;
    if (!gesture) return;
    if (!gesture.before) {
      this.readWindow(chordWindow, gesture.sample - Math.round(0.004 * this.rate));
      gesture.before = chordDetector.chroma(chordWindow);
      return;
    }
    const age = this.samples - gesture.sample;
    if (age < chordWindow.length + 0.004 * this.rate) return;
    this.readWindow(chordWindow, this.samples);
    const noteFound = gesture.noteSent || this.held.some((event) => event.confidence >= TRUSTED);
    const chord = matchChord(chordDetector.chroma(chordWindow), gesture.before, gesture.noteSent);
    if (chord.confidence > (gesture.chord?.confidence ?? 0)) gesture.chord = chord;
    const settled =
      chord.confidence >= TRUSTED ||
      (noteFound && !gesture.strummed && chord.confidence < CHORD_HINT);
    if (settled || age >= CHORD_PATIENCE_SECONDS * this.rate) this.endGesture();
  }

  /** Tranche entre l'accord et les notes gardées. */
  private endGesture(): void {
    const { gesture, held } = this;
    this.gesture = null;
    this.held = [];
    if (!gesture) return;
    const { chord } = gesture;
    const sure = chord !== null && chord.confidence >= TRUSTED;
    if (sure) {
      this.pending = null;
      this.active = null;
      this.change = null;
      this.lastChord = gesture.sample;
      if (this.announced !== null) this.emitOff(this.announced, this.samples);
    } else {
      held.forEach((event) => this.emit(event));
    }
    const hint = !gesture.noteSent && !held.some((event) => event.confidence >= TRUSTED);
    if (chord && (sure || (hint && chord.confidence >= CHORD_HINT))) {
      this.events.push({ type: 'chord', time: this.timeOf(gesture.sample), ...chord });
    }
  }

  private emit(event: TrackedNote): void {
    this.events.push(event);
    this.announced = event.type === 'on' ? event.midi : null;
  }

  private emitOff(midi: number, sample: number): void {
    this.emit({ type: 'off', midi, time: this.timeOf(sample), velocity: 0, confidence: 1 });
  }

  /** Date l'attaque : hausse de niveau la plus brusque parmi les sons récents. */
  private steepestRise(): number {
    const sum = (powers: Float64Array, slice: number) =>
      powers[slice % HISTORY]! + powers[(slice + 1) % HISTORY]! + powers[(slice + 2) % HISTORY]!;
    const reach = Math.ceil(this.window.length / this.sliceSize) + 6;
    let best = this.slices;
    let steepest = -Infinity;
    for (let slice = Math.max(3, this.slices - reach); slice <= this.slices - 3; slice++) {
      const rise =
        toDb(sum(this.powers, slice)) -
        toDb(sum(this.powers, slice - 3)) +
        toDb(sum(this.sharpPowers, slice)) -
        toDb(sum(this.sharpPowers, slice - 3));
      if (rise > steepest) {
        steepest = rise;
        best = slice;
      }
    }
    return best * this.sliceSize;
  }

  /** Mémorise le son présent juste avant l'attaque ; false s'il n'y avait que du bruit. */
  private captureResonance(attack: number): boolean {
    const window = this.longWindow;
    this.readWindow(window, attack - Math.round(0.004 * this.rate));
    const tail = LEVEL_SLICES * this.sliceSize;
    let power = 0;
    let tailPower = 0;
    for (let i = 0; i < window.length; i++) {
      const x = window[i]! ** 2;
      power += x;
      if (i >= window.length - tail) tailPower += x;
    }
    power /= window.length;
    tailPower /= tail;
    if (toDb(tailPower) < this.noiseDb! + RESONANCE_DB) return false;
    this.resonanceDetector.setReference(window, Math.min(1, tailPower / power));
    return true;
  }

  /** Copie dans `target` les échantillons qui précèdent `end`. */
  private readWindow(target: Float64Array, end: number): void {
    const { ring } = this;
    const start = end - target.length + ring.length;
    for (let i = 0; i < target.length; i++) target[i] = ring[(start + i) % ring.length]!;
  }

  private checkRelease(): void {
    if (!this.active || this.pending) return;
    const floor = Math.max(this.noiseDb! + KEEP_ABOVE_NOISE_DB, MIN_LEVEL_DB);
    const quiet = this.levelDb < floor || this.levelDb < this.active.peakDb - 40;
    this.quietSlices = quiet ? this.quietSlices + 1 : 0;
    const unheard = this.samples - this.active.lastHeard > 0.12 * this.rate;
    if (this.quietSlices >= 8 || unheard) this.release(this.samples);
  }

  private analysePitch(): void {
    if (this.pending) this.studyAttack(this.pending);
    else if (this.active) {
      const { frequency, clarity } = this.detector.detect(this.window);
      this.follow(this.active, this.toPitch(frequency), clarity);
    }
  }

  private toPitch(frequency: number): number {
    const valid = frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY;
    return valid ? frequencyToMidi(frequency) : NaN;
  }

  private studyAttack(pending: PendingAttack): void {
    const window = pending.resonance ? this.longWindow : this.window;
    // Tant que la fenêtre déborde avant l'attaque, elle mélange deux sons.
    if (this.samples - window.length < pending.sample + 0.004 * this.rate) return;
    this.readWindow(window, this.samples);
    pending.frames++;
    const { frequency, clarity, share } = pending.resonance
      ? this.resonanceDetector.detectAboveReference(window)
      : { ...this.detector.detect(window), share: 1 };
    const pitch = this.toPitch(frequency);
    if (clarity > 0.6 && share >= MIN_NEW_SHARE && !Number.isNaN(pitch)) {
      pending.pitches.push(pitch);
      pending.clarities.push(clarity);
      pending.shares.push(share);
    }

    const limits = pending.resonance ? RESONANT : CLEAN;
    const last = pending.pitches.slice(-DECISION_FRAMES);
    const steady =
      last.length === DECISION_FRAMES &&
      Math.max(...last) - Math.min(...last) < limits.spread &&
      Math.min(...pending.clarities.slice(-DECISION_FRAMES)) > limits.steady;
    if (!steady && pending.frames < MAX_PENDING_FRAMES) return;

    this.pending = null;
    if (pending.pitches.length < DECISION_FRAMES) return;
    const middle = median(steady ? last : pending.pitches);
    const agreeing = pending.clarities.filter(
      (_, i) => Math.abs(pending.pitches[i]! - middle) < SAME_NOTE,
    );
    const agreement = steady ? 1 : agreeing.length / pending.frames;
    if (agreement < 0.5) return;
    const periodicity = (median(agreeing) - limits.none) / (limits.full - limits.none);
    const novelty = Math.min(1, median(pending.shares) / SURE_NEW_SHARE);
    const kind = checkNote(this.window, midiToFrequency(middle), this.rate);
    const confidence = clamp01(periodicity) * agreement * novelty * (kind === 'phantom' ? 0.5 : 1);
    const clear = kind === 'real' && confidence >= CLEAR_NOTE;
    this.begin(Math.round(middle), pending.sample, pending.peakDb, confidence, clear);
  }

  /** Suit la note en cours, et repère un changement de hauteur sans attaque (note liée). */
  private follow(active: ActiveNote, pitch: number, clarity: number): void {
    const distance = Math.abs(pitch - active.midi);
    const harmonic = HARMONIC_INTERVALS.has(Math.round(distance));
    if (clarity > 0.6 && (distance < 0.8 || harmonic)) {
      active.lastHeard = this.samples;
      this.change = null;
      if (distance < 0.8 && clarity > ALONE_CLARITY) active.aloneFrames++;
      else if (active.aloneFrames < ALONE_FRAMES) active.aloneFrames = 0;
      return;
    }
    const known = this.ringing.some((note) => Math.abs(note.midi - pitch) < 1.5);
    const trusted = clarity > ALONE_CLARITY && active.aloneFrames >= ALONE_FRAMES;
    if (Number.isNaN(pitch) || known || !trusted) {
      this.change = null;
      return;
    }
    if (!this.change || Math.abs(pitch - this.change.midi) > SAME_NOTE) {
      const sample = this.samples - this.window.length / 2;
      this.change = { midi: pitch, sample, frames: 1 };
      return;
    }
    this.change.frames++;
    if (this.change.frames < CHANGE_FRAMES) return;
    this.begin(Math.round(this.change.midi), this.change.sample, this.levelDb, 1, true);
  }

  private begin(
    midi: number,
    sample: number,
    peakDb: number,
    confidence: number,
    clear: boolean,
  ): void {
    if (this.active) this.release(sample);
    this.active = { midi, peakDb, lastHeard: this.samples, aloneFrames: 0 };
    this.ringing = this.ringing.filter((note) => note.midi !== midi);
    this.ringing.push({ midi, peakDb, until: this.samples + RINGING_SECONDS * this.rate });
    this.change = null;
    this.quietSlices = 0;
    const velocity = Math.max(0.05, clamp01((peakDb + 60) / 50));
    const on: TrackedNote = { type: 'on', midi, time: this.timeOf(sample), velocity, confidence };
    const { gesture } = this;
    // Une note douteuse, ou prise dans une suite rapide, peut appartenir à un accord.
    if (gesture && (gesture.strummed || !clear)) this.held.push(on);
    else {
      if (gesture) gesture.noteSent = true;
      this.emit(on);
    }
  }

  private release(sample: number): void {
    if (!this.active) return;
    const { midi } = this.active;
    this.active = null;
    // Un « off » ne précède jamais son « on » : il attend avec lui.
    if (this.held.some((event) => event.type === 'on' && event.midi === midi)) {
      this.held.push({ type: 'off', midi, time: this.timeOf(sample), velocity: 0, confidence: 1 });
    } else this.emitOff(midi, sample);
    this.change = null;
    this.quietSlices = 0;
  }

  private timeOf(sample: number): number {
    return this.anchorTime + (sample - this.anchorSample) / this.rate;
  }
}
