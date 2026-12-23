import type {
  AudioOutput,
  InputError,
  InputSource,
  NoteEvent,
  PlayerEvent,
} from '../contracts';

export interface InputOptions {
  /** Latence à retrancher, en millisecondes (typiquement `calibrator.get(source)`). */
  latencyMs?: () => number;
}

/** Les adaptateurs n'ont besoin que de l'horloge de la sortie audio. */
export type Clock = Pick<AudioOutput, 'context'>;

export function createListeners<T>() {
  const listeners = new Set<(value: T) => void>();
  return {
    add(listener: (value: T) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(value: T) {
      listeners.forEach((listener) => listener(value));
    },
  };
}

/**
 * Instant d'un événement sur l'horloge AudioContext.
 * `eventMs` est l'horodatage du navigateur (même repère que `performance.now()`).
 */
export function toAudioTime(context: AudioContext, eventMs?: number, latencyMs = 0): number {
  let age = eventMs ? (performance.now() - eventMs) / 1000 : 0;
  // Certains navigateurs ou pilotes donnent des horodatages fantaisistes : on les ignore.
  if (!(age > 0 && age < 1)) age = 0;
  return context.currentTime - age - latencyMs / 1000;
}

/**
 * Notes tenues, rangées par « doigt » (touche, message MIDI, appui). Une hauteur émet un seul
 * « on » à la première prise et un seul « off » quand plus rien ne la tient.
 */
export function createNotes(source: InputSource, clock: Clock, options: InputOptions) {
  const events = createListeners<PlayerEvent>();
  const errors = createListeners<InputError>();
  const held = new Map<string, number>();
  const isHeld = (midi: number) => [...held.values()].includes(midi);

  function emit(type: NoteEvent['type'], midi: number, velocity: number, eventMs?: number) {
    const time = toAudioTime(clock.context, eventMs, options.latencyMs?.() ?? 0);
    events.emit({ type, midi, velocity, time, source, confidence: 1 });
  }

  function release(key: string, eventMs?: number) {
    const midi = held.get(key);
    if (midi === undefined) return;
    held.delete(key);
    if (!isHeld(midi)) emit('off', midi, 0, eventMs);
  }

  function press(key: string, midi: number, velocity: number, eventMs?: number) {
    // Un « on » répété sans « off » (certains claviers) : nouvelle attaque, pas de note bloquée.
    release(key, eventMs);
    const sounding = isHeld(midi);
    held.set(key, midi);
    if (!sounding) emit('on', midi, velocity, eventMs);
  }

  return {
    press,
    release,
    releaseWhere(match: (key: string) => boolean) {
      [...held.keys()].filter(match).forEach((key) => release(key));
    },
    releaseAll() {
      [...held.keys()].forEach((key) => release(key));
    },
    subscribe: events.add,
    onError: errors.add,
    fail: errors.emit,
  };
}

/**
 * Appelle `release` quand l'application perd la main : les relâchements ne nous parviendront pas.
 * Renvoie la fonction qui retire les écouteurs.
 */
export function watchFocusLoss(release: () => void, withBlur = true): () => void {
  if (typeof window === 'undefined') return () => {};
  const hidden = () => {
    if (document.visibilityState === 'hidden') release();
  };
  if (withBlur) window.addEventListener('blur', release);
  window.addEventListener('pagehide', release);
  document.addEventListener('visibilitychange', hidden);
  return () => {
    window.removeEventListener('blur', release);
    window.removeEventListener('pagehide', release);
    document.removeEventListener('visibilitychange', hidden);
  };
}
