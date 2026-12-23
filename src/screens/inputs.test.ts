import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InputAdapter, InputSource } from '../contracts';

const started: InputSource[] = [];

vi.mock('../app/services', () => {
  const adapter = (source: InputSource): InputAdapter => ({
    source,
    isSupported: () => source !== 'mic',
    listDevices: async () => [],
    start: async () => {
      started.push(source);
    },
    stop: () => {},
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
    expect(started).toEqual(['midi', 'touch', 'keyboard']);
  });

  it('rejette avec une InputError si l’entrée n’existe pas', async () => {
    await expect(connect('mic', () => {}).start()).rejects.toEqual({ code: 'unsupported' });
  });

  it('n’ouvre plus rien après un arrêt', async () => {
    const connection = connect('touch', () => {});
    const pending = connection.start();
    connection.stop();
    await pending;
    expect(started).toEqual(['touch']);
  });
});
