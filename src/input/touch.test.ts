// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { collect, fakeClock, setVisibility } from './testUtils';
import { createTouchAdapter } from './touch';

afterEach(() => setVisibility('visible'));

function setup(latencyMs = 0) {
  const clock = fakeClock();
  const touch = createTouchAdapter(clock, { latencyMs: () => latencyMs });
  return { clock, touch, ...collect(touch) };
}

describe('TouchAdapter', () => {
  it('date les événements sur l’horloge audio, latence corrigée', () => {
    const { touch, events } = setup(20);
    touch.press(60);
    expect(events[0]).toEqual({
      type: 'on',
      midi: 60,
      velocity: 0.8,
      time: 9.98,
      source: 'touch',
      confidence: 1,
    });
  });

  it('accepte plusieurs doigts à la fois', () => {
    const { touch, summary } = setup();
    touch.press(60);
    touch.press(64);
    touch.press(67);
    touch.release(64);
    touch.release(60);
    touch.release(67);
    expect(summary()).toEqual(['on 60', 'on 64', 'on 67', 'off 64', 'off 60', 'off 67']);
  });

  it('garde la note tant qu’un des deux doigts posés dessus reste', () => {
    const { touch, summary } = setup();
    touch.press(60);
    touch.press(60);
    touch.release(60);
    expect(summary()).toEqual(['on 60']);
    touch.release(60);
    touch.release(60);
    expect(summary()).toEqual(['on 60', 'off 60']);
  });

  it.each([
    ['la perte de focus', () => window.dispatchEvent(new Event('blur'))],
    ['l’onglet caché', () => setVisibility('hidden')],
    ['la sortie de page', () => window.dispatchEvent(new Event('pagehide'))],
  ])('relâche tout à %s', (_label, lose) => {
    const { touch, summary } = setup();
    touch.press(60);
    touch.press(60);
    touch.press(62);
    lose();
    expect(summary()).toEqual(['on 60', 'on 62', 'off 60', 'off 62']);
    touch.release(60);
    touch.press(60);
    expect(summary().at(-1)).toBe('on 60');
  });

  it('relâche tout à l’arrêt, puis ignore les appuis jusqu’au redémarrage', async () => {
    const { touch, summary } = setup();
    touch.press(60);
    touch.stop();
    touch.press(62);
    expect(summary()).toEqual(['on 60', 'off 60']);
    await touch.start();
    touch.press(62);
    expect(summary().at(-1)).toBe('on 62');
  });
});
