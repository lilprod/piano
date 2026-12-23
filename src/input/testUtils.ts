import type { PlayerEvent } from '../contracts';

/** Horloge audio factice, réglable à la main. */
export function fakeClock(currentTime = 10) {
  const context = { currentTime } as { currentTime: number };
  return { context: context as AudioContext, time: context };
}

export function collect(adapter: {
  subscribe(listener: (event: PlayerEvent) => void): () => void;
}) {
  const events: PlayerEvent[] = [];
  adapter.subscribe((event) => events.push(event));
  const summary = () =>
    events.map((event) => (event.type === 'chord' ? event.name : `${event.type} ${event.midi}`));
  return { events, summary };
}

export function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}
