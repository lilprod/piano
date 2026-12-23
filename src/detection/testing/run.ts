import { NoteTracker, type TrackedChord, type TrackedNote } from '../note-tracker';

/** Taille des blocs d'un AudioWorklet. */
export const BLOCK = 128;

interface Timed {
  /** Fin du bloc pendant lequel l'événement est sorti. */
  emittedAt: number;
}
export type TimedNote = TrackedNote & Timed;
export type TimedChord = TrackedChord & Timed;

/** Passe un signal dans la détection, bloc par bloc, comme le fil audio. */
export function track(signal: Float32Array, sampleRate: number, startTime = 0) {
  const tracker = new NoteTracker(sampleRate);
  const events: (TimedNote | TimedChord)[] = [];
  for (let i = 0; i + BLOCK <= signal.length; i += BLOCK) {
    const time = startTime + i / sampleRate;
    for (const event of tracker.process(signal.subarray(i, i + BLOCK), time)) {
      events.push({ ...event, emittedAt: time + BLOCK / sampleRate });
    }
  }
  return events;
}

export function trackNotes(signal: Float32Array, sampleRate: number, startTime = 0): TimedNote[] {
  return track(signal, sampleRate, startTime).filter((event) => event.type !== 'chord');
}

/** Seuil sous lequel le moteur ignore un événement du micro (docs/JEU_AUDIO.md). */
export const TRUSTED = 0.6;

export function trustedOns(events: TimedNote[]): TimedNote[] {
  return events.filter((event) => event.type === 'on' && event.confidence >= TRUSTED);
}
