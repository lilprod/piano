/**
 * Moteur de jeu pur. Le temps (horloge AudioContext) lui est toujours fourni.
 *
 * Le résultat ne dépend que des appels `start`, `handle`, `pause` et `resume` : la position et les
 * échéances sont calculées, jamais accumulées d'un `tick` à l'autre. Une note manquée reste donc
 * rattrapable par un événement arrivé en retard mais daté dans la fenêtre (détection au micro).
 */
import type {
  Chart,
  ChartNote,
  ChordEvent,
  EngineState,
  GameEngine,
  Judgement,
  NoteEvent,
  NoteResult,
  PlayerEvent,
  RunOptions,
  RunResult,
} from '../contracts';
import {
  EPSILON,
  MIN_MIC_CONFIDENCE,
  WEIGHTS,
  contextOf,
  judge,
  penalizedExtras,
  starsFor,
  windowsFor,
} from './rules';

export interface EngineConfig {
  /** Temps de décompte avant le morceau ; une mesure par défaut. */
  countdownBeats?: number;
}

/** Attente après la dernière fenêtre avant de finir : le micro signale les notes en retard. */
export const LATE_EVENT_GRACE = 0.25;
/** Au micro, un accord est reconnu jusqu'à 0,4 s après l'attaque, plus la latence de l'appareil. */
export const MIC_LATE_EVENT_GRACE = 0.5;
/** Mode attente : avance maximale, en temps du morceau, pour jouer la note suivante. */
export const WAIT_ANTICIPATION_BEATS = 1;

interface Hit {
  lap: number;
  index: number;
  judgement: Judgement;
  offsetMs: number;
  /** Temps de jeu (pauses déduites). */
  at: number;
  viaChord: boolean;
  /** Mode attente : dernière fois que la note a été jouée, reprises comprises. */
  heardAt?: number;
}

interface Group {
  /** startBeat commun. */
  beat: number;
  indices: number[];
}

interface Run {
  chart: Chart;
  options: RunOptions;
  /** Temps du morceau par seconde. */
  rate: number;
  from: number;
  /** Infinity hors boucle. */
  lapLength: number;
  endBeat: number;
  notes: ChartNote[];
  groups: Group[];
  hasChords: boolean;
  startTime: number;
  /** Position connue : au temps de jeu `anchorTime`, le morceau est à `anchorBeat`. */
  anchorTime: number;
  anchorBeat: number;
  /** Les positions en temps sont « déroulées » : elles croissent d'un tour de boucle à l'autre. */
  pauses: { from: number; to: number }[];
  now: number;
  hits: Map<string, Hit>;
  extras: { lap: number; at: number }[];
  /** Mode attente : numéro du groupe attendu (tous tours confondus) et son avancement. */
  nextGroup: number;
  pending: Set<number>;
  mistake: boolean;
  /**
   * Mode attente : notes d'un accord rejoué en entier qui peuvent encore arriver alors que le groupe
   * vient d'être complété.
   */
  tail: { at: number; indices: number[] };
  version: number;
  cache?: { key: string; combo: number; maxCombo: number; accuracy: number; results: Map<string, NoteResult> };
}

const keyOf = (lap: number, index: number) => `${lap}:${index}`;

export function createGameEngine(config: EngineConfig = {}): GameEngine {
  let run: Run | undefined;

  function start(chart: Chart, options: RunOptions, time: number): void {
    const speed = Math.min(1, Math.max(0.5, options.speed));
    const loop = options.loop && options.loop.toBeat > options.loop.fromBeat ? options.loop : undefined;
    const notes = chart.notes
      .filter((note) => !loop || (note.startBeat >= loop.fromBeat && note.startBeat < loop.toBeat))
      .sort((a, b) => a.startBeat - b.startBeat);
    const groups: Group[] = [];
    notes.forEach((note, index) => {
      const last = groups[groups.length - 1];
      if (last && note.startBeat - last.beat <= EPSILON) last.indices.push(index);
      else groups.push({ beat: note.startBeat, indices: [index] });
    });
    const from = loop?.fromBeat ?? 0;
    const countdown = Math.max(0, config.countdownBeats ?? chart.beatsPerBar);
    run = {
      chart,
      options: { ...options, speed, loop },
      rate: (chart.bpm * speed) / 60,
      from,
      lapLength: loop ? loop.toBeat - loop.fromBeat : Infinity,
      endBeat: Math.max(from, ...notes.map((note) => note.startBeat + note.durationBeats)),
      notes,
      groups,
      hasChords: notes.some((note) => note.chord !== undefined),
      startTime: time,
      anchorTime: time,
      anchorBeat: from - countdown,
      pauses: [],
      now: time,
      hits: new Map(),
      extras: [],
      nextGroup: 0,
      pending: new Set(groups[0]?.indices),
      mistake: false,
      tail: { at: time, indices: [] },
      version: 0,
    };
  }

  // ---------- Temps ----------

  /** Temps de jeu : le temps de l'horloge moins la durée des pauses. */
  function gameTime(r: Run, time: number): number {
    let paused = 0;
    for (const pause of r.pauses) {
      if (time > pause.from) paused += Math.min(time, pause.to) - pause.from;
    }
    return time - paused;
  }

  const inPause = (r: Run, time: number) => r.pauses.some((p) => time > p.from && time < p.to);
  const isPaused = (r: Run) => r.pauses[r.pauses.length - 1]?.to === Infinity;

  /** Instant (temps de jeu) où le morceau atteint une position, sans arrêt d'ici là. */
  const timeOfBeat = (r: Run, beat: number) => r.anchorTime + (beat - r.anchorBeat) / r.rate;

  const lapOfBeat = (r: Run, beat: number) =>
    r.lapLength === Infinity ? 0 : Math.max(0, Math.floor((beat - r.from) / r.lapLength + EPSILON));

  const lapOffset = (r: Run, lap: number) => (lap === 0 ? 0 : lap * r.lapLength);

  function pendingGroup(r: Run): { lap: number; group: Group; beat: number } | undefined {
    const count = r.groups.length;
    if (count === 0) return undefined;
    const lap = Math.floor(r.nextGroup / count);
    if (lap > 0 && r.lapLength === Infinity) return undefined;
    const group = r.groups[r.nextGroup % count];
    return { lap, group, beat: group.beat + lapOffset(r, lap) };
  }

  function beatAt(r: Run, time: number): number {
    const beat = r.anchorBeat + (time - r.anchorTime) * r.rate;
    if (r.options.mode !== 'wait') return beat;
    return Math.min(beat, pendingGroup(r)?.beat ?? Infinity);
  }

  function isFinished(r: Run, time: number): boolean {
    if (r.lapLength !== Infinity) return false;
    if (r.options.mode === 'wait') {
      return !pendingGroup(r) && beatAt(r, time) >= r.endBeat - EPSILON;
    }
    return time >= finishTime(r) - EPSILON;
  }

  function finishTime(r: Run): number {
    const last = r.notes[r.notes.length - 1];
    const lastDeadline = last
      ? timeOfBeat(r, last.startBeat) + windowsFor(r.options.source).ok + (r.options.source === 'mic' ? MIC_LATE_EVENT_GRACE : LATE_EVENT_GRACE)
      : -Infinity;
    return Math.max(timeOfBeat(r, r.endBeat), lastDeadline);
  }

  // ---------- Entrées ----------

  function handle(event: PlayerEvent): void {
    const r = run;
    if (!r) return;
    if (event.type === 'off') return;
    if (contextOf(event.source) !== contextOf(r.options.source)) return;
    if (event.source === 'mic' && event.confidence < MIN_MIC_CONFIDENCE) return;
    if (inPause(r, event.time)) return;
    const time = gameTime(r, event.time);
    if (time < r.startTime) return;
    if (r.lapLength === Infinity) {
      if (r.options.mode === 'flow' && time > finishTime(r) + EPSILON) return;
      if (r.options.mode === 'wait' && !pendingGroup(r) && beatAt(r, time) > r.endBeat + EPSILON) return;
    }
    r.now = Math.max(r.now, time);
    const matched = r.options.mode === 'wait' ? matchWait(r, event, time) : matchFlow(r, event, time);
    if (matched === 'extra') addExtra(r, time);
    if (matched !== 'ignored') r.version += 1;
  }

  type Match = 'hit' | 'extra' | 'ignored';

  function addExtra(r: Run, time: number): void {
    // Pendant le décompte, essayer des touches ne coûte rien.
    const tolerance = windowsFor(r.options.source).ok * r.rate;
    const beat = beatAt(r, time);
    if (beat < r.from - tolerance - EPSILON) return;
    r.extras.push({ lap: lapOfBeat(r, beat), at: time });
    r.mistake = true;
  }

  const fitsEvent = (note: ChartNote, event: NoteEvent | ChordEvent) =>
    event.type === 'chord' ? note.chord === event.name : note.midi === event.midi;

  function matchFlow(r: Run, event: NoteEvent | ChordEvent, time: number): Match {
    if (event.type === 'chord' && !r.hasChords) return 'ignored';
    const window = windowsFor(event.source).ok;
    const currentLap = lapOfBeat(r, beatAt(r, time));
    const firstLap = Math.max(0, currentLap - 1);
    const lastLap = r.lapLength === Infinity ? 0 : currentLap + 1;
    let best: { lap: number; index: number; gap: number; offset: number } | undefined;
    let echo = false;

    for (let lap = firstLap; lap <= lastLap; lap += 1) {
      const shift = lapOffset(r, lap);
      r.notes.forEach((note, index) => {
        if (!fitsEvent(note, event)) return;
        const offset = time - timeOfBeat(r, note.startBeat + shift);
        const gap = Math.abs(offset);
        if (gap > window + EPSILON) return;
        const previous = r.hits.get(keyOf(lap, index));
        if (previous) {
          // Le micro peut signaler l'accord puis l'une de ses notes : ce n'est pas une faute.
          if (event.type === 'chord' || previous.viaChord) echo = true;
          return;
        }
        if (!best || gap < best.gap - EPSILON) best = { lap, index, gap, offset };
      });
    }

    if (!best) return echo ? 'ignored' : 'extra';
    const { lap, index, offset } = best;
    const judgement = judge(offset, event.source);
    const record = (noteIndex: number) =>
      r.hits.set(keyOf(lap, noteIndex), {
        lap,
        index: noteIndex,
        judgement,
        offsetMs: Math.round(offset * 1e6) / 1000,
        at: time,
        viaChord: event.type === 'chord',
      });

    if (event.type === 'chord') {
      const beat = r.notes[index].startBeat;
      r.notes.forEach((note, other) => {
        if (note.chord !== event.name || Math.abs(note.startBeat - beat) > EPSILON) return;
        if (!r.hits.has(keyOf(lap, other))) record(other);
      });
    } else {
      record(index);
    }
    return 'hit';
  }

  function matchWait(r: Run, event: NoteEvent | ChordEvent, time: number): Match {
    if (event.type === 'chord' && !r.hasChords) return 'ignored';
    const window = windowsFor(event.source).ok;
    // La fin d'une reprise n'est ni une faute, ni le début du groupe suivant.
    if (event.type !== 'chord' && time - r.tail.at <= window + EPSILON) {
      const late = r.tail.indices.findIndex((index) => fitsEvent(r.notes[index], event));
      if (late >= 0) {
        r.tail.indices.splice(late, 1);
        return 'ignored';
      }
    }
    const waited = pendingGroup(r);
    const stopTime = waited ? timeOfBeat(r, waited.beat) : Infinity;
    const wanted = waited ? [...r.pending].filter((index) => fitsEvent(r.notes[index], event)) : [];

    if (!waited || wanted.length === 0) {
      // Une note déjà validée du groupe en cours, rejouée : après une fausse note, on reprend
      // naturellement tout l'accord.
      const replayed = waited?.group.indices.find(
        (index) => !r.pending.has(index) && fitsEvent(r.notes[index], event),
      );
      if (waited && replayed !== undefined) {
        r.hits.get(keyOf(waited.lap, replayed))!.heardAt = time;
        return 'ignored';
      }
      const echo = [...r.hits.values()].some(
        (hit) =>
          fitsEvent(r.notes[hit.index], event) &&
          (hit.viaChord || event.type === 'chord') &&
          time - hit.at <= window + EPSILON,
      );
      return echo ? 'ignored' : 'extra';
    }
    // Trop en avance : ni validée ni pénalisée, le mode attente ne juge pas le rythme.
    if (time < stopTime - WAIT_ANTICIPATION_BEATS / r.rate - EPSILON) return 'ignored';

    const judgement: Judgement = r.mistake ? 'ok' : 'perfect';
    // Un événement de note ne valide qu'une note ; un accord valide toutes les siennes.
    for (const index of event.type === 'chord' ? wanted : wanted.slice(0, 1)) {
      r.pending.delete(index);
      r.hits.set(keyOf(waited.lap, index), {
        lap: waited.lap,
        index,
        judgement,
        offsetMs: 0,
        at: time,
        viaChord: event.type === 'chord',
      });
    }
    if (r.pending.size === 0) {
      // Le temps repart d'ici s'il était arrêté sur ce groupe.
      if (time >= stopTime) {
        r.anchorTime = time;
        r.anchorBeat = waited.beat;
      }
      // Les notes validées lors d'un essai précédent et pas encore rejouées peuvent suivre.
      r.tail = {
        at: time,
        indices: waited.group.indices.filter((index) => {
          const hit = r.hits.get(keyOf(waited.lap, index))!;
          return (hit.heardAt ?? hit.at) < time - window - EPSILON;
        }),
      };
      r.nextGroup += 1;
      r.mistake = false;
      r.pending = new Set(pendingGroup(r)?.group.indices);
    }
    return 'hit';
  }

  // ---------- État ----------

  /** Notes dont la fenêtre est passée, pour le tour donné. Les notes sont triées. */
  function expiredCount(r: Run, lap: number): number {
    if (r.options.mode === 'wait') return 0;
    // Au micro, on attend un peu avant d'annoncer « raté » : la note arrive parfois en retard.
    const wait = r.options.source === 'mic' ? MIC_LATE_EVENT_GRACE : 0;
    const limit = r.now - windowsFor(r.options.source).ok - wait - EPSILON;
    const shift = lapOffset(r, lap);
    let low = 0;
    let high = r.notes.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (timeOfBeat(r, r.notes[middle].startBeat + shift) < limit) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** Score du passage en cours (du morceau entier hors boucle). */
  function score(r: Run) {
    const lap = lapOfBeat(r, beatAt(r, r.now));
    const expired = expiredCount(r, lap);
    const key = `${r.version}:${lap}:${expired}`;
    if (r.cache?.key === key) return r.cache;

    const deadline = windowsFor(r.options.source).ok;
    const shift = lapOffset(r, lap);
    const results = new Map<string, NoteResult>();
    const outcomes: { at: number; hit: boolean }[] = [];
    let weight = 0;
    r.notes.forEach((note, index) => {
      const hit = r.hits.get(keyOf(lap, index));
      if (hit) {
        results.set(note.id, { noteId: note.id, judgement: hit.judgement, offsetMs: hit.offsetMs });
        outcomes.push({ at: hit.at, hit: true });
        weight += WEIGHTS[hit.judgement];
      } else if (index < expired) {
        results.set(note.id, { noteId: note.id, judgement: 'miss', offsetMs: null });
        outcomes.push({ at: timeOfBeat(r, note.startBeat + shift) + deadline, hit: false });
      }
    });
    let extras = 0;
    for (const extra of r.extras) {
      if (extra.lap !== lap) continue;
      extras += 1;
      outcomes.push({ at: extra.at, hit: false });
    }
    outcomes.sort((a, b) => a.at - b.at || Number(a.hit) - Number(b.hit));
    let combo = 0;
    let maxCombo = 0;
    for (const outcome of outcomes) {
      combo = outcome.hit ? combo + 1 : 0;
      maxCombo = Math.max(maxCombo, combo);
    }
    const expected = r.notes.length + penalizedExtras(extras, r.notes.length, r.options.source);
    r.cache = {
      key,
      combo,
      maxCombo,
      accuracy: r.notes.length ? weight / expected : 0,
      results,
    };
    return r.cache;
  }

  /** Oublie les tours trop anciens pour recevoir encore un événement. */
  function prune(r: Run): void {
    if (r.lapLength === Infinity) return;
    const oldest = lapOfBeat(r, beatAt(r, r.now)) - 1;
    for (const [key, hit] of r.hits) if (hit.lap < oldest) r.hits.delete(key);
    if (r.extras.length && r.extras[0].lap < oldest) {
      r.extras = r.extras.filter((extra) => extra.lap >= oldest);
    }
  }

  function status(r: Run): EngineState['status'] {
    if (isFinished(r, r.now)) return 'finished';
    if (isPaused(r)) return 'paused';
    const beat = beatAt(r, r.now);
    if (beat < r.from - EPSILON) return 'countdown';
    if (r.options.mode === 'wait') {
      const waited = pendingGroup(r);
      if (waited && beat >= waited.beat - EPSILON) return 'waiting';
    }
    return 'running';
  }

  return {
    start,
    handle,
    tick(time): EngineState {
      const r = run;
      if (!r) return { status: 'idle', beat: 0, combo: 0, accuracy: 0, results: new Map() };
      r.now = Math.max(r.now, gameTime(r, time));
      prune(r);
      const raw = beatAt(r, r.now);
      const lap = lapOfBeat(r, raw);
      const { combo, accuracy, results } = score(r);
      return { status: status(r), beat: raw - lapOffset(r, lap), combo, accuracy, results };
    },
    pause(time): void {
      const r = run;
      if (!r || isPaused(r)) return;
      const at = gameTime(r, time);
      if (isFinished(r, at)) return;
      r.now = Math.max(r.now, at);
      r.pauses.push({ from: time, to: Infinity });
    },
    resume(time): void {
      const r = run;
      if (!r || !isPaused(r)) return;
      const pause = r.pauses[r.pauses.length - 1];
      pause.to = Math.max(pause.from, time);
    },
    result(): RunResult | null {
      const r = run;
      if (!r || !isFinished(r, r.now)) return null;
      const { accuracy, maxCombo, results } = score(r);
      return {
        chartId: r.chart.id,
        instrument: r.chart.instrument,
        context: contextOf(r.options.source),
        mode: r.options.mode,
        aid: r.options.aid,
        speed: r.options.speed,
        accuracy,
        stars: starsFor(accuracy),
        maxCombo,
        perNote: r.notes.map(
          (note) => results.get(note.id) ?? { noteId: note.id, judgement: 'miss', offsetMs: null },
        ),
      };
    },
  };
}
