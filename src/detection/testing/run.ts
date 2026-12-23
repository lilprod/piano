import { NoteTracker, type TrackedNote } from '../note-tracker';

/** Taille des blocs d'un AudioWorklet. */
export const BLOCK = 128;

export interface TimedNote extends TrackedNote {
  /** Fin du bloc pendant lequel l'événement est sorti. */
  emittedAt: number;
}

/** Passe un signal dans la détection, bloc par bloc, comme le fil audio. */
export function trackNotes(signal: Float32Array, sampleRate: number, startTime = 0): TimedNote[] {
  const tracker = new NoteTracker(sampleRate);
  const events: TimedNote[] = [];
  for (let i = 0; i + BLOCK <= signal.length; i += BLOCK) {
    const time = startTime + i / sampleRate;
    for (const event of tracker.process(signal.subarray(i, i + BLOCK), time)) {
      events.push({ ...event, emittedAt: time + BLOCK / sampleRate });
    }
  }
  return events;
}

/** Seuil sous lequel le moteur ignore un événement du micro (docs/JEU_AUDIO.md). */
export const TRUSTED = 0.6;

export function trustedOns(events: TimedNote[]): TimedNote[] {
  return events.filter((event) => event.type === 'on' && event.confidence >= TRUSTED);
}
