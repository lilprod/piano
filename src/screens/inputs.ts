/** Branchement des entrées : un écran écoute une source réelle, ou l'écran et le clavier ensemble. */
import { services } from '../app/services';
import type { InputError, InputSource, PlayerEvent } from '../contracts';

export const isVirtual = (source: InputSource) => source === 'touch' || source === 'keyboard';

export interface Connection {
  /** Rejette avec une InputError. */
  start(deviceId?: string): Promise<void>;
  stop(): void;
}

export function connect(
  source: InputSource,
  onEvent: (event: PlayerEvent) => void,
  onError: (error: InputError) => void = () => {},
  /** Ajoute l'écran et le clavier, même si l'instrument manque : exploration seulement, jamais en partie. */
  withScreen = false,
): Connection {
  const screen: InputSource[] = ['touch', 'keyboard'];
  const sources: InputSource[] = isVirtual(source) ? screen : withScreen ? [...screen, source] : [source];
  const adapters = sources.map((name) => services.inputs[name]);
  let unsubscribe: (() => void)[] = [];
  /** Change à chaque arrêt : un démarrage dépassé ne doit plus rien ouvrir. */
  let generation = 0;
  const stop = () => {
    generation += 1;
    unsubscribe.forEach((off) => off());
    unsubscribe = [];
    adapters.forEach((adapter) => adapter.stop());
  };
  return {
    start: async (deviceId) => {
      stop();
      const current = generation;
      unsubscribe = adapters.flatMap((adapter) => [adapter.subscribe(onEvent), adapter.onError(onError)]);
      try {
        for (const adapter of adapters) {
          if (current !== generation) return;
          // L'écran reste jouable même si le clavier d'ordinateur n'existe pas.
          if (adapter.source === 'keyboard' && !adapter.isSupported()) continue;
          if (!adapter.isSupported()) throw { code: 'unsupported' } satisfies InputError;
          await adapter.start(deviceId);
        }
      } catch (error) {
        if (current === generation) {
          if (withScreen && !isVirtual(source)) services.inputs[source].stop();
          else stop();
        }
        throw toInputError(error);
      }
    },
    stop,
  };
}

export function toInputError(error: unknown): InputError {
  if (error && typeof error === 'object' && 'code' in error) return error as InputError;
  return { code: 'unknown', detail: String(error) };
}
