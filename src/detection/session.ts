import type { InputError } from '../contracts';
import { openMicrophone, type Clock, type Microphone } from './microphone';
import type { DetectionMode } from './worklet';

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

/** Démarrage et arrêt du micro, communs à la détection des notes et à l'accordeur. */
export function createSession(
  clock: Clock,
  mode: DetectionMode,
  handlers: { onMessage(message: unknown): void; onStopped(): void },
) {
  const errors = createListeners<InputError>();
  let microphone: Microphone | undefined;
  /** Change à chaque `start` ou `stop`, pour abandonner un démarrage devenu inutile. */
  let generation = 0;

  function stop() {
    generation++;
    microphone?.close();
    microphone = undefined;
    handlers.onStopped();
  }

  return {
    async start(deviceId?: string) {
      stop();
      const current = generation;
      const opened = await openMicrophone({
        // Lu ici et pas à la création : le contexte audio peut naître au premier geste.
        get context() {
          return clock.context;
        },
        mode,
        deviceId,
        onMessage: (message) => {
          if (current === generation) handlers.onMessage(message);
        },
        onLost: (error) => {
          if (current !== generation) return;
          stop();
          errors.emit(error);
        },
      }).catch((error: unknown) => {
        // Arrêté entre-temps : l'échec n'intéresse plus personne.
        if (current === generation) throw error;
        return undefined;
      });
      if (current === generation) microphone = opened;
      else opened?.close();
    },
    stop,
    onError: errors.add,
  };
}
