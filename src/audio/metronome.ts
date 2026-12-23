import type { AudioOutput, Metronome } from '../contracts';

/** Les clics sont programmés ce temps à l'avance sur l'horloge audio. */
const LOOKAHEAD = 0.1;
const TICK_MS = 25;

const validBpm = (bpm: number) => Number.isFinite(bpm) && bpm > 0;

export function createMetronome(audio: AudioOutput): Metronome {
  const listeners = new Set<(beat: number, time: number) => void>();
  let timer: ReturnType<typeof setInterval> | undefined;
  let interval = 1;
  let perBar = 4;
  let beat = 0;
  let next = 0;

  function schedule() {
    const now = audio.context.currentTime;
    // Minuteur ralenti (onglet caché) : on saute les temps passés au lieu de les jouer en rafale.
    while (next < now - 0.02) {
      next += interval;
      beat = (beat + 1) % perBar;
    }
    while (timer !== undefined && next < now + LOOKAHEAD) {
      const current = beat;
      const time = next;
      next += interval;
      beat = (beat + 1) % perBar;
      audio.click(current === 0, time);
      listeners.forEach((listener) => listener(current, time));
    }
  }

  function stop() {
    clearInterval(timer);
    timer = undefined;
  }

  return {
    start(bpm, beatsPerBar) {
      stop();
      if (!validBpm(bpm)) return;
      interval = 60 / bpm;
      perBar = Math.max(1, Math.floor(beatsPerBar) || 1);
      beat = 0;
      next = audio.context.currentTime + 0.05;
      timer = setInterval(schedule, TICK_MS);
      schedule();
    },
    setTempo(bpm) {
      // Le prochain temps est déjà fixé : le nouvel écart s'applique à partir de lui.
      if (validBpm(bpm)) interval = 60 / bpm;
    },
    stop,
    onBeat(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
