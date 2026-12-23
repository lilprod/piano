import type { Instrument } from '../contracts';

/**
 * Amplitude maximale d'une voix : 10 voix à pleine vélocité (0,85) plus un clic (0,1)
 * restent sous le seuil du limiteur.
 */
export const VOICE_PEAK = 0.085;

/** Source sonore d'une note, déjà reliée à `destination` et programmée à `start`. */
export interface Tone {
  sources: AudioScheduledSourceNode[];
  /** Instant où le son s'éteint de lui-même, même sans relâchement. */
  end: number;
  /** Constante de temps de l'étouffement au relâchement, en secondes. */
  releaseTau: number;
}

export function frequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

const PIANO_HARMONICS = [0, 1, 0.5, 0.28, 0.18, 0.1, 0.07, 0.04];
const GUITAR_SECONDS = 3;

export function createSynth(context: BaseAudioContext) {
  let pianoWave: PeriodicWave | undefined;
  const strings = new Map<number, { buffer: AudioBuffer; rate: number }>();

  function piano(midi: number, peak: number, start: number, destination: AudioNode): Tone {
    pianoWave ??= context.createPeriodicWave(
      new Float32Array(PIANO_HARMONICS.length),
      new Float32Array(PIANO_HARMONICS),
    );
    const f = frequency(midi);
    const tau = Math.min(2.2, Math.max(0.3, 1.2 * 2 ** ((60 - midi) / 24)));
    const end = start + Math.min(10, tau * 6);

    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(peak, start + 0.004);
    envelope.gain.setTargetAtTime(0, start + 0.004, tau);

    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = -3;
    filter.frequency.setValueAtTime(Math.min(12000, f * 12), start);
    filter.frequency.setTargetAtTime(Math.min(8000, f * 3), start, 0.4);
    filter.connect(envelope);
    envelope.connect(destination);

    // Deux cordes légèrement désaccordées, comme sur un piano.
    const sources = [-2, 2].map((cents) => {
      const oscillator = context.createOscillator();
      oscillator.setPeriodicWave(pianoWave!);
      oscillator.frequency.value = f;
      oscillator.detune.value = cents;
      const half = context.createGain();
      half.gain.value = 0.5;
      oscillator.connect(half);
      half.connect(filter);
      oscillator.start(start);
      oscillator.stop(end);
      return oscillator;
    });
    return { sources, end, releaseTau: 0.07 };
  }

  /** Corde pincée (Karplus-Strong), calculée une fois par note puis gardée en mémoire. */
  function stringFor(midi: number) {
    let cached = strings.get(midi);
    if (cached) return cached;
    const sampleRate = context.sampleRate;
    const f = frequency(midi);
    const period = Math.max(2, Math.floor(sampleRate / f - 0.5));
    const buffer = context.createBuffer(1, Math.ceil(sampleRate * GUITAR_SECONDS), sampleRate);
    const data = buffer.getChannelData(0);
    pluck(data, period, 10 ** (-3 / (2.5 * f)), sampleRate);
    // La boucle résonne à sampleRate / (period + 0,5) : la vitesse de lecture rattrape la justesse.
    cached = { buffer, rate: (f * (period + 0.5)) / sampleRate };
    strings.set(midi, cached);
    return cached;
  }

  function guitar(midi: number, peak: number, start: number, destination: AudioNode): Tone {
    const { buffer, rate } = stringFor(midi);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const level = context.createGain();
    level.gain.value = peak;
    source.connect(level);
    level.connect(destination);
    const end = start + buffer.duration / rate;
    source.start(start);
    source.stop(end);
    return { sources: [source], end, releaseTau: 0.04 };
  }

  return (instrument: Instrument, midi: number, peak: number, start: number, out: AudioNode) =>
    (instrument === 'guitar' ? guitar : piano)(midi, peak, start, out);
}

/** Remplit `data` avec le son d'une corde pincée, normalisé à 1. */
export function pluck(data: Float32Array, period: number, decay: number, sampleRate: number): void {
  let seed = 12345;
  const noise = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  let previous = 0;
  let mean = 0;
  for (let i = 0; i <= period; i++) {
    previous = 0.4 * previous + 0.6 * noise();
    data[i] = previous;
    mean += previous / (period + 1);
  }
  for (let i = 0; i <= period; i++) data[i] -= mean;
  for (let i = period + 1; i < data.length; i++) {
    data[i] = decay * 0.5 * (data[i - period] + data[i - period - 1]);
  }
  let max = 0;
  for (const value of data) max = Math.max(max, Math.abs(value));
  const fade = Math.min(data.length, Math.round(sampleRate * 0.02));
  for (let i = 0; i < data.length; i++) {
    data[i] *= Math.min(1, (data.length - 1 - i) / fade) / (max || 1);
  }
}
