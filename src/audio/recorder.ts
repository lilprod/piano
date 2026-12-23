import type {
  AudioOutput,
  ChordName,
  Instrument,
  PlayerEvent,
  Recorder,
  Recording,
} from '../contracts';

const LOOKAHEAD = 0.15;
const TICK_MS = 25;
const CHORD_SECONDS = 1.2;

/** Un enregistrement au micro peut contenir des accords : voici les notes à rejouer. */
const CHORDS: Record<Instrument, Record<ChordName, number[]>> = {
  piano: {
    C: [60, 64, 67],
    F: [53, 57, 60],
    G: [55, 59, 62],
    D: [62, 66, 69],
    Em: [52, 55, 59],
    Am: [57, 60, 64],
    Dm: [50, 53, 57],
  },
  guitar: {
    C: [48, 52, 55, 60, 64],
    F: [53, 57, 60, 65],
    G: [43, 47, 50, 55, 59, 67],
    D: [50, 57, 62, 66],
    Em: [40, 47, 52, 55, 59, 64],
    Am: [45, 52, 57, 60, 64],
    Dm: [50, 57, 62, 65],
  },
};

export function createRecorder(audio: AudioOutput): Recorder {
  let take: { instrument: Instrument; startedAt: number; events: PlayerEvent[] } | undefined;
  let instrument: Instrument = 'piano';
  let count = 0;

  let timer: ReturnType<typeof setInterval> | undefined;
  /** Notes envoyées à la sortie pendant la réécoute, avec leur instant de relâchement. */
  const sounding = new Map<number, number>();
  let playing: Instrument = 'piano';

  function stopPlayback() {
    if (timer === undefined) return;
    clearInterval(timer);
    timer = undefined;
    const now = audio.context.currentTime;
    sounding.forEach((offAt, midi) => {
      if (offAt > now) audio.noteOff(playing, midi, now);
    });
    sounding.clear();
  }

  return {
    start(next) {
      stopPlayback();
      instrument = next;
      take = { instrument: next, startedAt: audio.context.currentTime, events: [] };
    },

    push(event) {
      if (!take) return;
      // La correction de latence peut placer la toute première note juste avant le début.
      take.events.push({ ...event, time: Math.max(0, event.time - take.startedAt) });
    },

    stop(): Recording {
      const events: PlayerEvent[] = [];
      const held = new Set<number>();
      let durationSeconds = take ? audio.context.currentTime - take.startedAt : 0;
      for (const event of take?.events.sort((a, b) => a.time - b.time) ?? []) {
        durationSeconds = Math.max(durationSeconds, event.time);
        if (event.type === 'on') held.add(event.midi);
        // Relâchement d'une note enfoncée avant le début : sans objet.
        else if (event.type === 'off' && !held.delete(event.midi)) continue;
        events.push(event);
      }
      // Les notes encore tenues sont fermées à la fin.
      held.forEach((midi) => {
        events.push({
          type: 'off',
          midi,
          time: durationSeconds,
          velocity: 0,
          source: 'touch',
          confidence: 1,
        });
      });
      instrument = take?.instrument ?? instrument;
      take = undefined;
      const id = globalThis.crypto?.randomUUID?.() ?? `rec-${Date.now()}-${++count}`;
      return { id, instrument, createdAt: new Date().toISOString(), durationSeconds, events };
    },

    play(recording, onEnd) {
      stopPlayback();
      playing = recording.instrument;
      const events = [...recording.events].sort((a, b) => a.time - b.time);
      const startedAt = audio.context.currentTime + 0.05;
      const length = Math.max(recording.durationSeconds, events.at(-1)?.time ?? 0);
      let index = 0;

      const on = (midi: number, velocity: number, time: number) => {
        sounding.set(midi, Infinity);
        audio.noteOn(playing, midi, velocity, time);
      };
      const off = (midi: number, time: number) => {
        sounding.set(midi, time);
        audio.noteOff(playing, midi, time);
      };

      const schedule = () => {
        const now = audio.context.currentTime;
        for (; index < events.length; index++) {
          const event = events[index];
          const time = startedAt + event.time;
          if (time >= now + LOOKAHEAD) break;
          if (event.type === 'chord') {
            for (const midi of CHORDS[playing][event.name]) {
              on(midi, 0.6, time);
              off(midi, time + CHORD_SECONDS);
            }
          } else if (event.type === 'on') on(event.midi, event.velocity, time);
          else off(event.midi, time);
        }
        if (index === events.length && now >= startedAt + length) {
          stopPlayback();
          onEnd?.();
        }
      };
      timer = setInterval(schedule, TICK_MS);
      schedule();
    },

    stopPlayback,
  };
}
