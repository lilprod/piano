import type { AudioOutput, Instrument } from '../contracts';
import { createSynth, VOICE_PEAK, type Tone } from './synth';

const MAX_VOICES = 24;
/** Sous ce niveau le signal n'est pas modifié ; au-dessus il est arrondi sans dépasser 1. */
const LIMIT = 0.96;

export interface AudioOutputOptions {
  createContext?: () => AudioContext;
}

export interface MusiQuestAudioOutput extends AudioOutput {
  /** Étouffe tout, y compris les notes programmées (changement d'écran, par exemple). */
  allNotesOff(): void;
}

interface Voice extends Tone {
  instrument: Instrument;
  midi: number;
  start: number;
  /** Instant du relâchement ; Infinity tant que la note est tenue. */
  releaseAt: number;
  gate: GainNode;
}

function limiterCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const over = Math.abs(x) - LIMIT;
    curve[i] =
      over <= 0 ? x : Math.sign(x) * (LIMIT + (1 - LIMIT) * Math.tanh(over / (1 - LIMIT)));
  }
  return curve;
}

export function createAudioOutput(options: AudioOutputOptions = {}): MusiQuestAudioOutput {
  const createContext =
    options.createContext ?? (() => new AudioContext({ latencyHint: 'interactive' }));
  let graph:
    | { context: AudioContext; master: GainNode; synth: ReturnType<typeof createSynth> }
    | undefined;
  let volume = 1;
  let unlocked = false;
  let voices: Voice[] = [];

  function getGraph() {
    if (!graph) {
      const context = createContext();
      const master = context.createGain();
      master.gain.value = volume;
      const limiter = context.createWaveShaper();
      limiter.curve = limiterCurve();
      master.connect(limiter);
      limiter.connect(context.destination);
      graph = { context, master, synth: createSynth(context) };
    }
    return graph;
  }

  /** Après une veille, un appel téléphonique ou un onglet caché, le contexte reste suspendu. */
  function wake() {
    if (!unlocked || !graph) return;
    const { state } = graph.context;
    // Safari ajoute l'état « interrupted ».
    if (state !== 'running' && state !== 'closed') graph.context.resume().catch(() => {});
  }

  function watchSuspension() {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') wake();
    });
    // Certains navigateurs n'acceptent la reprise que pendant un geste.
    for (const type of ['pointerdown', 'touchend', 'keydown']) {
      document.addEventListener(type, wake, true);
    }
  }

  const at = (context: AudioContext, time?: number) =>
    Math.max(context.currentTime, time ?? context.currentTime);

  function release(voice: Voice, time: number, tau = voice.releaseTau) {
    if (voice.releaseAt <= time) return;
    voice.releaseAt = time;
    if (voice.start >= time) {
      // Pas encore commencée : elle ne doit jamais s'entendre.
      voice.gate.gain.setValueAtTime(0, 0);
      voice.end = voice.start;
      voice.sources.forEach((source) => source.stop(voice.start));
      return;
    }
    voice.gate.gain.cancelScheduledValues(time);
    voice.gate.gain.setTargetAtTime(0, time, tau);
    voice.end = Math.min(voice.end, time + tau * 8);
    voice.sources.forEach((source) => source.stop(voice.end));
  }

  return {
    get context() {
      return getGraph().context;
    },

    async unlock() {
      const { context } = getGraph();
      if (!unlocked) {
        unlocked = true;
        watchSuspension();
      }
      // iOS exige qu'un son soit lancé pendant le geste, avant tout `await`.
      const silence = context.createBufferSource();
      silence.buffer = context.createBuffer(1, 1, context.sampleRate);
      silence.connect(context.destination);
      silence.start();
      if (context.state !== 'running' && context.state !== 'closed') await context.resume();
    },

    noteOn(instrument, midi, velocity = 0.8, time) {
      if (!(velocity > 0)) return;
      const { context, master, synth } = getGraph();
      wake();
      const start = at(context, time);
      voices = voices.filter((voice) => voice.end > context.currentTime);
      for (const voice of voices) {
        if (voice.instrument === instrument && voice.midi === midi) release(voice, start, 0.02);
      }
      const held = voices.filter((voice) => voice.releaseAt > start);
      held.slice(0, Math.max(0, held.length - MAX_VOICES + 1)).forEach((v) => release(v, start));

      const gate = context.createGain();
      gate.connect(master);
      const tone = synth(instrument, midi, VOICE_PEAK * Math.min(1, velocity), start, gate);
      voices.push({ ...tone, instrument, midi, start, releaseAt: Infinity, gate });
    },

    noteOff(instrument, midi, time) {
      if (!graph) return;
      const when = at(graph.context, time);
      for (const voice of voices) {
        if (voice.instrument === instrument && voice.midi === midi) release(voice, when);
      }
    },

    allNotesOff() {
      if (!graph) return;
      const now = graph.context.currentTime;
      voices.forEach((voice) => release(voice, now));
    },

    click(accent, time) {
      const { context, master } = getGraph();
      wake();
      const start = at(context, time);
      const oscillator = context.createOscillator();
      oscillator.frequency.value = accent ? 1760 : 1175;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(accent ? 0.1 : 0.07, start + 0.001);
      envelope.gain.setTargetAtTime(0, start + 0.001, 0.012);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.start(start);
      oscillator.stop(start + 0.08);
    },

    setVolume(next) {
      if (!Number.isFinite(next)) return;
      volume = Math.min(1, Math.max(0, next));
      if (graph) graph.master.gain.setTargetAtTime(volume, graph.context.currentTime, 0.015);
    },
  };
}
