/** Exécuté dans le fil audio : transmet le son aux algorithmes purs, sans jamais l'enregistrer. */
import type { TunerReading } from '../contracts';
import { NoteTracker, type TrackedNote } from './note-tracker';
import { TunerAnalyzer } from './tuner-analyzer';

export type DetectionMode = 'notes' | 'tuner';
export type NotesMessage = TrackedNote[];
export type TunerMessage = (TunerReading | null)[];

// TypeScript ne décrit pas la portée globale d'un AudioWorklet.
declare const currentTime: number;
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(
  name: string,
  processor: new (options: AudioWorkletNodeOptions) => AudioWorkletProcessor,
): void;

class DetectionProcessor extends AudioWorkletProcessor {
  private readonly analyse: (block: Float32Array) => unknown[];
  private mono = new Float32Array(128);
  private running = true;

  constructor(options: AudioWorkletNodeOptions) {
    super();
    if ((options.processorOptions as { mode: DetectionMode }).mode === 'tuner') {
      const analyzer = new TunerAnalyzer(sampleRate);
      this.analyse = (block) => analyzer.process(block);
    } else {
      const tracker = new NoteTracker(sampleRate);
      this.analyse = (block) => tracker.process(block, currentTime);
    }
    this.port.onmessage = () => {
      this.running = false;
    };
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const channels = inputs[0] ?? [];
    const length = channels[0]?.length ?? outputs[0]?.[0]?.length ?? 128;
    if (this.mono.length !== length) this.mono = new Float32Array(length);
    // Somme des voies : une interface USB peut n'en remplir qu'une. Sans entrée, du silence.
    this.mono.fill(0);
    for (const channel of channels) {
      for (let i = 0; i < length; i++) this.mono[i]! += channel[i]!;
    }
    const results = this.analyse(this.mono);
    if (results.length > 0) this.port.postMessage(results);
    return this.running;
  }
}

registerProcessor('musiquest-detection', DetectionProcessor);
