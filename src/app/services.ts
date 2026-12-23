/**
 * Point unique qui fournit les implémentations des contrats.
 * L'application et les écrans ne doivent importer les services que d'ici.
 * Les implémentations factices sont remplacées une à une par l'orchestrateur.
 */
import type {
  AudioOutput,
  ContentCatalog,
  CreateRenderer,
  GameEngine,
  InputAdapter,
  LatencyCalibrator,
  Metronome,
  ProgressStore,
  Recorder,
  TouchAdapter,
  Tuner,
} from '../contracts';
import { createAudioOutput, createMetronome, createRecorder } from '../audio';
import { createContentCatalog } from '../content';
import { createLatencyCalibrator, createMicAdapter, createTuner } from '../detection';
import { createGameEngine } from '../engine';
import { createKeyboardAdapter, createMidiAdapter, createTouchAdapter } from '../input';
import { createMockProgress } from '../mocks/progress';
import { createRenderer } from '../render';

export interface Services {
  inputs: {
    midi: InputAdapter;
    mic: InputAdapter;
    keyboard: InputAdapter;
    touch: TouchAdapter;
  };
  tuner: Tuner;
  calibrator: LatencyCalibrator;
  audio: AudioOutput;
  metronome: Metronome;
  recorder: Recorder;
  content: ContentCatalog;
  progress: ProgressStore;
  /** Une nouvelle instance par partie. */
  createEngine(): GameEngine;
  /** Une nouvelle instance par canvas. */
  createRenderer: CreateRenderer;
}

const audio = createAudioOutput();
const calibrator = createLatencyCalibrator();

export const services: Services = {
  inputs: {
    midi: createMidiAdapter(audio, { latencyMs: () => calibrator.get('midi') }),
    mic: createMicAdapter(audio, { latencyMs: () => calibrator.get('mic') }),
    keyboard: createKeyboardAdapter(audio, { latencyMs: () => calibrator.get('keyboard') }),
    touch: createTouchAdapter(audio, { latencyMs: () => calibrator.get('touch') }),
  },
  tuner: createTuner(audio),
  calibrator,
  audio,
  metronome: createMetronome(audio),
  recorder: createRecorder(audio),
  content: createContentCatalog(),
  progress: createMockProgress(),
  createEngine: createGameEngine,
  createRenderer,
};
