import type { InputAdapter, InputError } from '../contracts';
import { createNotes, watchFocusLoss, type Clock, type InputOptions } from './base';

export interface MidiOptions extends InputOptions {
  /** Remplaçable dans les tests. */
  requestAccess?: () => Promise<MIDIAccess>;
}

function toInputError(error: unknown): InputError {
  const name = (error as { name?: string } | null)?.name;
  const detail = (error as { message?: string } | null)?.message;
  if (name === 'SecurityError' || name === 'NotAllowedError') {
    return { code: 'permission-denied', detail };
  }
  if (name === 'NotSupportedError') return { code: 'unsupported', detail };
  return { code: 'unknown', detail };
}

export function createMidiAdapter(clock: Clock, options: MidiOptions = {}): InputAdapter {
  const notes = createNotes('midi', clock, options);
  const request =
    options.requestAccess ??
    (typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function'
      ? () => navigator.requestMIDIAccess()
      : undefined);

  const listening = new Map<string, MIDIInput>();
  let access: MIDIAccess | undefined;
  let wanted: string | undefined;
  let unwatch: (() => void) | undefined;
  /** Change à chaque `start` ou `stop`, pour abandonner un démarrage devenu inutile. */
  let generation = 0;

  async function getAccess(): Promise<MIDIAccess> {
    if (!request) throw { code: 'unsupported' } satisfies InputError;
    try {
      access ??= await request();
    } catch (error) {
      throw toInputError(error);
    }
    return access;
  }

  const connected = (from: MIDIAccess) =>
    [...from.inputs.values()].filter((input) => input.state !== 'disconnected');

  function message(device: string, event: MIDIMessageEvent) {
    const [status = 0, data1 = 0, data2 = 0] = event.data ?? [];
    const type = status & 0xf0;
    const key = `${device}/${status & 0x0f}/${data1}`;
    if (type === 0x90 && data2 > 0) notes.press(key, data1, data2 / 127, event.timeStamp);
    // Beaucoup de claviers relâchent avec un « note on » de vélocité 0.
    else if (type === 0x90 || type === 0x80) notes.release(key, event.timeStamp);
    // « All sound off » et « All notes off ».
    else if (type === 0xb0 && (data1 === 120 || data1 === 123)) releaseDevice(device);
  }

  const releaseDevice = (device: string) =>
    notes.releaseWhere((key) => key.startsWith(`${device}/`));

  function detach(id: string) {
    const input = listening.get(id);
    if (!input) return;
    input.onmidimessage = null;
    listening.delete(id);
    releaseDevice(id);
  }

  /** Aligne les écouteurs sur les appareils branchés. */
  function sync() {
    if (!access) return;
    const present = connected(access).filter((input) => !wanted || input.id === wanted);
    for (const id of [...listening.keys()]) {
      if (present.some((input) => input.id === id)) continue;
      const label = listening.get(id)?.name ?? id;
      detach(id);
      notes.fail({ code: 'device-lost', detail: label });
    }
    for (const input of present) {
      if (listening.has(input.id)) continue;
      listening.set(input.id, input);
      input.onmidimessage = (event) => message(input.id, event);
    }
  }

  function stop() {
    generation++;
    [...listening.keys()].forEach(detach);
    notes.releaseAll();
    if (access) access.onstatechange = null;
    unwatch?.();
    unwatch = undefined;
  }

  return {
    source: 'midi',
    isSupported: () => !!request,

    async listDevices() {
      if (!request) return [];
      return connected(await getAccess()).map((input) => ({
        id: input.id,
        label: input.name ?? 'Appareil MIDI',
      }));
    },

    async start(deviceId) {
      stop();
      const current = generation;
      const granted = await getAccess();
      if (current !== generation) return;
      if (!connected(granted).some((input) => !deviceId || input.id === deviceId)) {
        throw { code: 'no-device' } satisfies InputError;
      }
      wanted = deviceId;
      granted.onstatechange = sync;
      // Pas de relâchement au simple `blur` : les messages MIDI continuent d'arriver.
      unwatch = watchFocusLoss(notes.releaseAll, false);
      sync();
    },

    stop,
    subscribe: notes.subscribe,
    onError: notes.onError,
  };
}
