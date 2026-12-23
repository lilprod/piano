// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createKeyboardAdapter } from './keyboard';
import { collect, fakeClock, setVisibility } from './testUtils';

const adapters: { stop(): void }[] = [];
afterEach(() => {
  adapters.splice(0).forEach((adapter) => adapter.stop());
  setVisibility('visible');
  document.body.replaceChildren();
});

async function setup() {
  const keyboard = createKeyboardAdapter(fakeClock());
  adapters.push(keyboard);
  await keyboard.start();
  return { keyboard, ...collect(keyboard) };
}

const down = (code: string, init: KeyboardEventInit = {}, target: EventTarget = window) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...init }),
  );
const up = (code: string) => window.dispatchEvent(new KeyboardEvent('keyup', { code }));

describe('clavier d’ordinateur', () => {
  it('se fie à `code` : même note en AZERTY et en QWERTY', async () => {
    const { summary } = await setup();
    down('KeyA', { key: 'q' });
    up('KeyA');
    down('KeyA', { key: 'a' });
    expect(summary()).toEqual(['on 60', 'off 60', 'on 60']);
  });

  it('ignore la répétition automatique', async () => {
    const { summary } = await setup();
    down('KeyD');
    down('KeyD', { repeat: true });
    down('KeyD', { repeat: true });
    up('KeyD');
    expect(summary()).toEqual(['on 64', 'off 64']);
  });

  it.each([
    ['la perte de focus', () => window.dispatchEvent(new Event('blur'))],
    ['l’onglet caché', () => setVisibility('hidden')],
    ['la touche Cmd', () => down('MetaLeft', { key: 'Meta', metaKey: true })],
  ])('relâche tout à %s', async (_label, lose) => {
    const { summary } = await setup();
    down('KeyA');
    down('KeyD');
    lose();
    up('KeyA');
    expect(summary()).toEqual(['on 60', 'on 64', 'off 60', 'off 64']);
  });

  it('relâche tout à l’arrêt et n’écoute plus', async () => {
    const { keyboard, summary } = await setup();
    down('KeyA');
    keyboard.stop();
    down('KeyS');
    expect(summary()).toEqual(['on 60', 'off 60']);
  });

  it('ne double pas les événements après deux démarrages', async () => {
    const { keyboard, summary } = await setup();
    await keyboard.start();
    down('KeyA');
    expect(summary()).toEqual(['on 60']);
  });

  it('change d’octave sans bloquer la note déjà tenue', async () => {
    const { summary } = await setup();
    down('KeyA');
    down('KeyX');
    down('KeyS');
    up('KeyA');
    up('KeyS');
    expect(summary()).toEqual(['on 60', 'on 74', 'off 60', 'off 74']);
  });

  it('laisse passer la saisie de texte et les raccourcis', async () => {
    const { summary } = await setup();
    const input = document.body.appendChild(document.createElement('input'));
    down('KeyA', {}, input);
    down('KeyS', { ctrlKey: true });
    down('Space');
    expect(summary()).toEqual([]);
  });
});
