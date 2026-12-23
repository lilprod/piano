import { describe, expect, it } from 'vitest';
import type { PlayerEvent } from '../contracts';
import { guitarChart, pianoChart } from './charts';
import { createMockContent } from './content';
import { createMockEngine } from './engine';
import { createMockTouch } from './input';

describe('services factices', () => {
  it.each([
    ['piano', pianoChart],
    ['guitar', guitarChart],
  ] as const)('relie leçon et chart pour %s', (instrument, chart) => {
    const content = createMockContent();
    const lessonId = content.worlds(instrument)[0]?.lessonIds[0] ?? '';
    const step = content.lesson(lessonId)?.steps.find((s) => s.kind === 'challenge');
    expect(step?.chartId).toBe(chart.id);
    expect(content.chart(chart.id)?.instrument).toBe(instrument);
  });

  it('émet les appuis tactiles', () => {
    const touch = createMockTouch();
    const events: PlayerEvent[] = [];
    const unsubscribe = touch.subscribe((event) => events.push(event));
    touch.press(60);
    unsubscribe();
    touch.release(60);
    expect(events).toMatchObject([{ type: 'on', midi: 60, source: 'touch' }]);
  });

  it('termine une partie et donne un résultat', () => {
    const engine = createMockEngine();
    engine.start(pianoChart, { mode: 'flow', speed: 1, aid: 'full', source: 'touch' }, 0);
    expect(engine.result()).toBeNull();
    expect(engine.tick(10).status).toBe('finished');
    expect(engine.result()?.chartId).toBe(pianoChart.id);
  });
});
