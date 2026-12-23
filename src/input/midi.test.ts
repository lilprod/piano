// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMidiAdapter } from './midi';
import { collect, fakeClock, setVisibility } from './testUtils';

const adapters: { stop(): void }[] = [];
afterEach(() => {
  adapters.splice(0).forEach((adapter) => adapter.stop());
  setVisibility('visible');
  vi.restoreAllMocks();
});

function port(id: string) {
  return {
    id,
    name: `Clavier ${id}`,
    state: 'connected',
    onmidimessage: null as ((event: unknown) => void) | null,
  };
}

function fakeMidi(...ports: ReturnType<typeof port>[]) {
  const inputs = new Map(ports.map((p) => [p.id, p]));
  const access = { inputs, onstatechange: null as (() => void) | null };
  return {
    requestAccess: async () => access as unknown as MIDIAccess,
    plug(p: ReturnType<typeof port>) {
      p.state = 'connected';
      inputs.set(p.id, p);
      access.onstatechange?.();
    },
    unplug(p: ReturnType<typeof port>) {
      p.state = 'disconnected';
      access.onstatechange?.();
    },
  };
}

const send = (p: ReturnType<typeof port>, data: number[], timeStamp = 0) =>
  p.onmidimessage?.({ data: new Uint8Array(data), timeStamp });

function setup(midi: ReturnType<typeof fakeMidi>, latencyMs = 0) {
  const adapter = createMidiAdapter(fakeClock(), {
    requestAccess: midi.requestAccess,
    latencyMs: () => latencyMs,
  });
  adapters.push(adapter);
  const errors: string[] = [];
  adapter.onError((error) => errors.push(error.code));
  return { adapter, errors, ...collect(adapter) };
}

describe('MIDI', () => {
  it('traite un « note on » de vélocité 0 comme un relâchement', async () => {
    const piano = port('a');
    const { adapter, events, summary } = setup(fakeMidi(piano));
    await adapter.start();
    send(piano, [0x90, 60, 127]);
    send(piano, [0x90, 60, 0]);
    send(piano, [0x93, 62, 64]);
    send(piano, [0x83, 62, 40]);
    expect(summary()).toEqual(['on 60', 'off 60', 'on 62', 'off 62']);
    expect(events[0]).toMatchObject({ velocity: 1, source: 'midi', confidence: 1 });
  });

  it('convertit l’horodatage vers l’horloge audio et corrige la latence', async () => {
    vi.spyOn(performance, 'now').mockReturnValue(5000);
    const piano = port('a');
    const { adapter, events } = setup(fakeMidi(piano), 10);
    await adapter.start();
    send(piano, [0x90, 60, 100], 4970);
    send(piano, [0x90, 61, 100], 123456);
    send(piano, [0x90, 62, 100], 0);
    expect(events[0].time).toBeCloseTo(10 - 0.03 - 0.01, 9);
    // Horodatages aberrants : on garde l'instant de réception.
    expect(events[1].time).toBeCloseTo(9.99, 9);
    expect(events[2].time).toBeCloseTo(9.99, 9);
  });

  it('ne bloque pas une note répétée sans relâchement', async () => {
    const piano = port('a');
    const { adapter, summary } = setup(fakeMidi(piano));
    await adapter.start();
    send(piano, [0x90, 60, 90]);
    send(piano, [0x90, 60, 90]);
    send(piano, [0x80, 60, 0]);
    expect(summary()).toEqual(['on 60', 'off 60', 'on 60', 'off 60']);
  });

  it('relâche et signale au débranchement, puis reprend au rebranchement', async () => {
    const piano = port('a');
    const midi = fakeMidi(piano);
    const { adapter, errors, summary } = setup(midi);
    await adapter.start('a');
    send(piano, [0x90, 60, 90]);
    midi.unplug(piano);
    expect(summary()).toEqual(['on 60', 'off 60']);
    expect(errors).toEqual(['device-lost']);
    expect(piano.onmidimessage).toBeNull();
    midi.plug(piano);
    send(piano, [0x90, 64, 90]);
    expect(summary().at(-1)).toBe('on 64');
  });

  it('écoute un appareil branché en cours de jeu, sans toucher aux notes des autres', async () => {
    const first = port('a');
    const second = port('b');
    const midi = fakeMidi(first);
    const { adapter, summary } = setup(midi);
    await adapter.start();
    send(first, [0x90, 60, 90]);
    midi.plug(second);
    send(second, [0x90, 67, 90]);
    midi.unplug(second);
    expect(summary()).toEqual(['on 60', 'on 67', 'off 67']);
  });

  it('relâche tout à l’arrêt, à l’onglet caché et sur « all notes off »', async () => {
    const piano = port('a');
    const { adapter, summary } = setup(fakeMidi(piano));
    await adapter.start();
    send(piano, [0x90, 60, 90]);
    send(piano, [0xb0, 123, 0]);
    send(piano, [0x90, 62, 90]);
    setVisibility('hidden');
    send(piano, [0x90, 64, 90]);
    adapter.stop();
    expect(summary()).toEqual(['on 60', 'off 60', 'on 62', 'off 62', 'on 64', 'off 64']);
    expect(piano.onmidimessage).toBeNull();
  });

  it('n’attache rien si `stop` arrive pendant la demande d’accès', async () => {
    const piano = port('a');
    const { adapter } = setup(fakeMidi(piano));
    const starting = adapter.start();
    adapter.stop();
    await starting;
    expect(piano.onmidimessage).toBeNull();
  });

  it('rejette avec une InputError', async () => {
    const none = setup(fakeMidi());
    await expect(none.adapter.start()).rejects.toMatchObject({ code: 'no-device' });
    const missing = setup(fakeMidi(port('a')));
    await expect(missing.adapter.start('z')).rejects.toMatchObject({ code: 'no-device' });
    const denied = createMidiAdapter(fakeClock(), {
      requestAccess: () => Promise.reject(new DOMException('non', 'SecurityError')),
    });
    await expect(denied.start()).rejects.toMatchObject({ code: 'permission-denied' });
    const unsupported = createMidiAdapter(fakeClock());
    expect(unsupported.isSupported()).toBe(false);
    await expect(unsupported.start()).rejects.toMatchObject({ code: 'unsupported' });
    expect(await unsupported.listDevices()).toEqual([]);
  });
});
