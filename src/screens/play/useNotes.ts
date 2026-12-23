import { useCallback, useEffect, useRef, useState } from 'react';
import { services } from '../../app/services';
import type { InputError, InputSource, Instrument, PlayerEvent } from '../../contracts';
import { connect, isVirtual, toInputError, type Connection } from '../inputs';
import { useApp } from '../store';

const RECONNECT_MS = 1000;

/**
 * Écoute la source choisie et tient à jour les notes enfoncées (sans rendu React).
 * L'écran, le clavier et le MIDI sont branchés tout de suite ; le micro à l'appel de `start`.
 * Un appareil débranché, ou absent au départ, est guetté puis branché.
 * Seuls l'écran et le clavier sont sonorisés : un vrai instrument s'entend déjà.
 */
export function useNotes(
  source: InputSource,
  instrument: Instrument,
  onEvent?: (event: PlayerEvent) => void,
  onLost?: () => void,
  withScreen = false,
) {
  const pressed = useRef(new Set<number>());
  const connection = useRef<Connection | null>(null);
  const callbacks = useRef({ onEvent, onLost });
  const [error, setError] = useState<InputError | null>(null);

  const [reconnected, setReconnected] = useState(false);

  useEffect(() => {
    callbacks.current = { onEvent, onLost };
  });

  useEffect(() => {
    const held = pressed.current;
    const next = connect(
      source,
      (event) => {
        const audible = isVirtual(event.source);
        if (event.type === 'on') {
          held.add(event.midi);
          if (audible) services.audio.noteOn(instrument, event.midi, event.velocity);
        } else if (event.type === 'off') {
          held.delete(event.midi);
          if (audible) services.audio.noteOff(instrument, event.midi);
        }
        callbacks.current.onEvent?.(event);
      },
      (lost) => {
        setError(lost);
        setReconnected(false);
        callbacks.current.onLost?.();
      },
      withScreen,
    );
    connection.current = next;
    if (source !== 'mic') {
      next.start(useApp.getState().devices[source]).catch((reason) => setError(toInputError(reason)));
    }
    return () => {
      next.stop();
      held.forEach((midi) => services.audio.noteOff(instrument, midi));
      held.clear();
      connection.current = null;
    };
  }, [source, instrument, withScreen]);

  /** Renvoie false si l'entrée ne démarre pas ; `error` dit alors pourquoi. */
  const start = useCallback(
    async (deviceId?: string) => {
      setError(null);
      if (isVirtual(source)) return true;
      try {
        await connection.current?.start(deviceId);
        return true;
      } catch (reason) {
        setError(toInputError(reason));
        return false;
      }
    },
    [source],
  );

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    if (error?.code !== 'device-lost' && error?.code !== 'no-device') return;
    // Seul un appareil perdu a un nom à retrouver ; sinon le premier venu convient.
    const wanted = error.code === 'device-lost' ? error.detail : undefined;
    const timer = window.setInterval(async () => {
      const list = await services.inputs[source].listDevices().catch(() => []);
      const back = list.find((device) => !wanted || device.label === wanted);
      if (!back || !(await start(back.id))) return;
      useApp.getState().setDevice(source, back.id);
      setReconnected(true);
    }, RECONNECT_MS);
    return () => window.clearInterval(timer);
  }, [error, source, start]);

  return { pressed, start, error, clearError, reconnected };
}
