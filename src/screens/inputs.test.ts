import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InputAdapter, InputSource } from '../contracts';

const started: InputSource[] = [];
const stopped: InputSource[] = [];

vi.mock('../app/services', () => {
  const adapter = (source: InputSource): InputAdapter => ({
    source,
    isSupported: () => source !== 'mic',
    listDevices: async () => [],
    start: async () => {
      started.push(source);
    },
    stop: () => {
      stopped.push(source);
    },
    subscribe: () => () => {},
    onError: () => () => {},
  });
  return {
    services: {
      inputs: { midi: adapter('midi'), mic: adapter('mic'), keyboard: adapter('keyboard'), touch: adapter('touch') },
    },
  };
});

const { connect } = await import('./inputs');

describe('connect', () => {
  beforeEach(() => {
    started.length = 0;
  });

  it('écoute l’écran et le clavier ensemble en jeu virtuel', async () => {
    await connect('touch', () => {}).start();
    expect(started).toEqual(['touch', 'keyboard']);
  });

  it('n’écoute que le vrai instrument en partie, et l’écran en plus seulement à l’exploration', async () => {
    await connect('midi', () => {}).start();
    expect(started).toEqual(['midi']);
    started.length = 0;
    await connect('midi', () => {}, undefined, true).start();
    expect(started).toEqual(['touch', 'keyboard', 'midi']);
  });

  it('rejette avec une InputError si l’entrée n’existe pas', async () => {
    await expect(connect('mic', () => {}).start()).rejects.toEqual({ code: 'unsupported' });
  });

  it('garde l’écran jouable à l’exploration quand l’instrument manque', async () => {
    const connection = connect('mic', () => {}, undefined, true);
    stopped.length = 0;
    await expect(connection.start()).rejects.toEqual({ code: 'unsupported' });
    expect(started).toEqual(['touch', 'keyboard']);
    // L'arrêt initial touche tout le monde ; l'échec n'arrête ensuite que l'instrument.
    expect(stopped).toEqual(['touch', 'keyboard', 'mic', 'mic']);
  });

  it('n’ouvre plus rien après un arrêt', async () => {
    const connection = connect('touch', () => {});
    const pending = connection.start();
    connection.stop();
    await pending;
    expect(started).toEqual(['touch']);
  });
});
