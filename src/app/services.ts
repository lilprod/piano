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
import { createMockAudio, createMockMetronome, createMockRecorder } from '../mocks/audio';
import { createMockContent } from '../mocks/content';
import { createMockEngine } from '../mocks/engine';
import { createMockCalibrator, createMockInput, createMockTouch, createMockTuner } from '../mocks/input';
import { createMockProgress } from '../mocks/progress';
import { createMockRenderer } from '../mocks/renderer';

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

export const services: Services = {
  inputs: {
    midi: createMockInput('midi'),
    mic: createMockInput('mic'),
    keyboard: createMockInput('keyboard'),
    touch: createMockTouch(),
  },
  tuner: createMockTuner(),
  calibrator: createMockCalibrator(),
  audio: createMockAudio(),
  metronome: createMockMetronome(),
  recorder: createMockRecorder(),
  content: createMockContent(),
  progress: createMockProgress(),
  createEngine: createMockEngine,
  createRenderer: createMockRenderer,
};
