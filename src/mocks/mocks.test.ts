import { describe, expect, it } from 'vitest';
import { services } from '../app/services';
import type { Instrument, PlayerEvent } from '../contracts';

describe('services factices', () => {
  it.each<Instrument>(['piano', 'guitar'])('relie leçon et chart pour %s', (instrument) => {
    const lessonId = services.content.worlds(instrument)[0]?.lessonIds[0] ?? '';
    const step = services.content.lesson(lessonId)?.steps.find((s) => s.kind === 'challenge');
    expect(step && services.content.chart(step.chartId)?.instrument).toBe(instrument);
  });

  it('émet les appuis tactiles', () => {
    const events: PlayerEvent[] = [];
    const unsubscribe = services.inputs.touch.subscribe((event) => events.push(event));
    services.inputs.touch.press(60);
    unsubscribe();
    services.inputs.touch.release(60);
    expect(events).toMatchObject([{ type: 'on', midi: 60, source: 'touch' }]);
  });

  it('termine une partie et donne un résultat', () => {
    const engine = services.createEngine();
    const chart = services.content.chart('piano-1-1-ex1');
    if (!chart) throw new Error('chart manquant');
    engine.start(chart, { mode: 'flow', speed: 1, aid: 'full', source: 'touch' }, 0);
    expect(engine.result()).toBeNull();
    expect(engine.tick(10).status).toBe('finished');
    expect(engine.result()?.chartId).toBe(chart.id);
  });
});
