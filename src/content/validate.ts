/**
 * Contrôle tout le contenu. Renvoie la liste des erreurs ; vide si tout est juste.
 * Les mesures complètes sont garanties par `buildChart` : un `Chart` ne garde pas les silences.
 */
import type { AidLevel, Chart, ChartNote, ChordShape, Instrument, Lesson } from '../contracts';
import { CHORD_PITCHES, isChordName } from './chords';
import { openMidi } from './guitar';
import type { ContentData, Teaches } from './types';

const EPSILON = 1e-6;
const INSTRUMENT_LABEL = '(piano|guitar)';
const LESSON_ID = new RegExp(`^${INSTRUMENT_LABEL}-([1-9])-([1-5])$`);
const WORLD_ID = new RegExp(`^${INSTRUMENT_LABEL}-([1-9])$`);
const SONG_ID = new RegExp(`^${INSTRUMENT_LABEL}-song-[a-z0-9-]+$`);
/** Aide du défi par monde, pour les leçons puis pour le concert (docs/PROGRAMME.md). */
const WORLD_AID: AidLevel[] = ['full', 'partial', 'partial', 'score', 'score', 'score'];
const CONCERT_AID: AidLevel[] = ['score', 'score', 'score', 'memory', 'memory', 'memory'];
const WORLD_COUNT: Record<Instrument, number> = { piano: 5, guitar: 5 };
const SONG_COUNT = 6;

type Report = (message: string) => void;

function duplicates(ids: string[]): string[] {
  return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
}

/** Notes d'un même accord : même `chord` et même `startBeat`. */
function chordGroups(chart: Chart): ChartNote[][] {
  const groups = new Map<string, ChartNote[]>();
  for (const note of chart.notes) {
    if (note.chord === undefined) continue;
    const key = `${note.startBeat}/${note.chord}`;
    groups.set(key, [...(groups.get(key) ?? []), note]);
  }
  return [...groups.values()];
}

function checkShape(shape: ChordShape, report: Report): void {
  const where = `Schéma ${shape.name}`;
  if (shape.frets.length !== 6 || shape.fingers.length !== 6) {
    report(`${where} : il faut 6 cordes`);
    return;
  }
  const pitches = new Set<number>();
  shape.frets.forEach((fret, index) => {
    const finger = shape.fingers[index];
    if ((fret === null) !== (finger === null) || (fret === 0) !== (finger === 0)) {
      report(`${where} : doigt incohérent sur la corde ${6 - index}`);
    }
    if (fret !== null) pitches.add((openMidi((6 - index) as 1 | 2 | 3 | 4 | 5 | 6) + fret) % 12);
  });
  const expected = CHORD_PITCHES[shape.name];
  if (pitches.size !== expected.length || !expected.every((pitch) => pitches.has(pitch))) {
    report(`${where} : les cordes jouées ne donnent pas l'accord`);
  }
}

function checkNote(note: ChartNote, chart: Chart, report: Report): void {
  const where = `${chart.id}, ${note.id}`;
  if (!Number.isInteger(note.midi) || note.midi < 0 || note.midi > 127) report(`${where} : midi invalide`);
  if (!(note.startBeat >= 0) || !(note.durationBeats > 0)) report(`${where} : temps invalide`);
  const barEnd = (Math.floor(note.startBeat / chart.beatsPerBar + EPSILON) + 1) * chart.beatsPerBar;
  if (note.startBeat + note.durationBeats > barEnd + EPSILON) report(`${where} : dépasse la mesure`);
  if (note.chord !== undefined && !isChordName(note.chord)) report(`${where} : accord inconnu`);

  if (chart.instrument === 'piano') {
    if (note.string !== undefined || note.fret !== undefined) report(`${where} : corde ou case au piano`);
    if (note.hand === undefined) report(`${where} : main manquante`);
    if (note.finger === 0) report(`${where} : doigt 0 au piano`);
    return;
  }
  if (note.hand !== undefined) report(`${where} : main à la guitare`);
  if (note.finger === 5) report(`${where} : doigt 5 à la guitare`);
  if (note.string === undefined || note.fret === undefined) {
    report(`${where} : corde ou case manquante`);
    return;
  }
  if (!Number.isInteger(note.fret) || note.fret < 0 || note.fret > 12) report(`${where} : case invalide`);
  if (note.midi !== openMidi(note.string) + note.fret) report(`${where} : midi différent de corde à vide + case`);
  if ((note.fret === 0) !== (note.finger === 0) && note.finger !== undefined) {
    report(`${where} : doigt 0 réservé à la corde à vide`);
  }
}

function checkChart(chart: Chart, shapes: ChordShape[], report: Report): void {
  if (!chart.title.trim()) report(`${chart.id} : titre vide`);
  if (!chart.origin.trim()) report(`${chart.id} : origine non renseignée`);
  if (!(chart.bpm > 0)) report(`${chart.id} : tempo invalide`);
  if (!Number.isInteger(chart.beatsPerBar) || chart.beatsPerBar < 1) report(`${chart.id} : mesure invalide`);
  if (![1, 2, 3, 4, 5].includes(chart.difficulty)) report(`${chart.id} : difficulté invalide`);
  if (chart.notes.length === 0) {
    report(`${chart.id} : aucune note`);
    return;
  }
  for (const id of duplicates(chart.notes.map((note) => note.id))) report(`${chart.id} : note ${id} en double`);

  const busyUntil = new Map<number, number>();
  let previous = 0;
  for (const note of chart.notes) {
    checkNote(note, chart, report);
    if (note.startBeat < previous) report(`${chart.id}, ${note.id} : notes non triées`);
    previous = note.startBeat;
    const key = chart.instrument === 'guitar' ? (note.string ?? 0) : note.midi;
    if (note.startBeat < (busyUntil.get(key) ?? 0) - EPSILON) {
      report(`${chart.id}, ${note.id} : chevauchement sur la même ${chart.instrument === 'guitar' ? 'corde' : 'touche'}`);
    }
    busyUntil.set(key, note.startBeat + note.durationBeats);
  }

  for (const group of chordGroups(chart)) {
    const name = group[0]?.chord;
    if (name === undefined || !isChordName(name)) continue;
    const where = `${chart.id}, accord ${name} au temps ${group[0]?.startBeat}`;
    if (chart.instrument === 'piano') {
      const played = new Set(group.map((note) => note.midi % 12));
      const expected = CHORD_PITCHES[name];
      if (played.size !== expected.length || !expected.every((pitch) => played.has(pitch))) {
        report(`${where} : hauteurs non conformes`);
      }
      continue;
    }
    const shape = shapes.find((candidate) => candidate.name === name);
    const wanted = shape?.frets.flatMap((fret, index) => (fret === null ? [] : [`${6 - index}:${fret}`]));
    const played = group.map((note) => `${note.string}:${note.fret}`);
    if (!wanted || [...wanted].sort().join() !== [...played].sort().join()) {
      report(`${where} : non conforme au schéma`);
    }
  }
}

/** Identifiants de la leçon et de tous ses prérequis, sans boucler sur un cycle. */
function closure(id: string, lessons: Map<string, Lesson>, seen = new Set<string>()): Set<string> {
  if (seen.has(id)) return seen;
  seen.add(id);
  for (const required of lessons.get(id)?.requires ?? []) closure(required, lessons, seen);
  return seen;
}

function hasCycle(id: string, lessons: Map<string, Lesson>): boolean {
  return (lessons.get(id)?.requires ?? []).some((required) => closure(required, lessons).has(id));
}

/** Notes et accords du morceau absents de ce qui a été enseigné. */
function checkTaught(chart: Chart, taught: Teaches[], label: string, report: Report): void {
  const midi = new Set(taught.flatMap((item) => item.midi ?? []));
  const positions = new Set(taught.flatMap((item) => item.positions ?? []).map((p) => `${p.string}:${p.fret}`));
  const chords = new Set(taught.flatMap((item) => item.chords ?? []));
  const unknown = new Set<string>();
  for (const note of chart.notes) {
    if (note.chord !== undefined) {
      if (!chords.has(note.chord)) unknown.add(`accord ${note.chord}`);
    } else if (chart.instrument === 'piano') {
      if (!midi.has(note.midi)) unknown.add(`note ${note.midi}`);
    } else if (!positions.has(`${note.string}:${note.fret}`)) {
      unknown.add(`corde ${note.string} case ${note.fret}`);
    }
  }
  for (const item of unknown) report(`${label} : ${chart.id} utilise ${item}, pas encore enseigné`);
}

function previousLessonId(instrument: Instrument, world: number, rank: number): string | undefined {
  if (rank > 1) return `${instrument}-${world}-${rank - 1}`;
  return world > 1 ? `${instrument}-${world - 1}-5` : undefined;
}

function checkLesson(lesson: Lesson, data: ContentData, report: Report): void {
  const lessons = new Map(data.lessons.map((item) => [item.id, item]));
  const charts = new Map(data.charts.map((item) => [item.id, item]));
  const { id } = lesson;
  const match = LESSON_ID.exec(id);
  if (!match || match[1] !== lesson.instrument) {
    report(`${id} : identifiant de leçon invalide`);
    return;
  }
  const world = Number(match[2]);
  const rank = Number(match[3]);
  if (world > WORLD_COUNT[lesson.instrument]) report(`${id} : monde hors programme`);

  for (const text of [lesson.title, lesson.goal, lesson.newSkill]) {
    if (!text.trim()) report(`${id} : texte vide`);
  }
  if (lesson.worldId !== `${lesson.instrument}-${world}`) report(`${id} : monde incohérent`);
  if (!data.worlds.some((item) => item.id === lesson.worldId && item.lessonIds.includes(id))) {
    report(`${id} : absente de son monde`);
  }
  for (const required of lesson.requires) {
    if (!lessons.has(required)) report(`${id} : prérequis inconnu ${required}`);
  }
  if (hasCycle(id, lessons)) report(`${id} : cycle dans les prérequis`);
  const previous = previousLessonId(lesson.instrument, world, rank);
  if (lesson.requires.join() !== (previous ?? '')) report(`${id} : doit exiger ${previous ?? 'aucune leçon'}`);

  const teaches = data.teaches[id] ?? {};
  if (lesson.isConcert !== (rank === 5)) report(`${id} : seule la leçon 5 est un concert`);
  if (lesson.isConcert) {
    if (lesson.newSkill !== 'Concert') report(`${id} : newSkill doit valoir « Concert »`);
    if (Object.values(teaches).some((list) => list.length > 0)) report(`${id} : un concert n'enseigne rien`);
  }

  const taught = [...closure(id, lessons)].map((item) => data.teaches[item] ?? {});
  if (!lesson.steps.some((step) => step.kind === 'challenge')) report(`${id} : aucun défi`);
  for (const step of lesson.steps) {
    if (step.kind === 'explain' || step.kind === 'gesture') {
      if (!step.text.trim()) report(`${id} : étape sans texte`);
      if (step.kind === 'gesture' && (!step.illustration.trim() || step.checks.length === 0)) {
        report(`${id} : geste sans illustration ou sans vérification`);
      }
      continue;
    }
    if (step.kind === 'practice' && !(step.speed >= 0.5 && step.speed <= 1)) report(`${id} : vitesse hors limites`);
    if (step.kind === 'challenge') {
      const aid = (lesson.isConcert ? CONCERT_AID : WORLD_AID)[world - 1];
      if (step.aid !== aid) report(`${id} : aide du défi attendue « ${aid} »`);
    }
    const chart = charts.get(step.chartId);
    if (!chart) report(`${id} : morceau inconnu ${step.chartId}`);
    else if (chart.instrument !== lesson.instrument) report(`${id} : ${chart.id} est pour l'autre instrument`);
    else checkTaught(chart, taught, id, report);
  }
}

/** Le programme complet (docs/PROGRAMME.md) : mondes de 5 leçons et chansons de chaque instrument. */
function checkProgramme(data: ContentData, report: Report): void {
  for (const instrument of ['piano', 'guitar'] as const) {
    for (let world = 1; world <= WORLD_COUNT[instrument]; world++) {
      for (let rank = 1; rank <= 5; rank++) {
        const id = `${instrument}-${world}-${rank}`;
        if (!data.lessons.some((lesson) => lesson.id === id)) report(`Programme : leçon ${id} manquante`);
      }
    }
    const songs = data.charts.filter((chart) => chart.kind === 'song' && chart.instrument === instrument);
    if (songs.length !== SONG_COUNT) {
      report(`Programme : ${songs.length} chansons de ${instrument} au lieu de ${SONG_COUNT}`);
    }
  }
}

export function validateContent(data: ContentData): string[] {
  const errors: string[] = [];
  const report: Report = (message) => errors.push(message);

  const ids = [...data.worlds, ...data.lessons, ...data.charts].map((item) => item.id);
  for (const id of duplicates(ids)) report(`Identifiant en double : ${id}`);
  for (const name of duplicates(data.chordShapes.map((shape) => shape.name))) report(`Schéma en double : ${name}`);

  for (const shape of data.chordShapes) checkShape(shape, report);
  for (const chart of data.charts) checkChart(chart, data.chordShapes, report);

  for (const world of data.worlds) {
    const match = WORLD_ID.exec(world.id);
    if (!match || match[1] !== world.instrument || Number(match[2]) !== world.order) {
      report(`${world.id} : identifiant ou ordre de monde invalide`);
    }
    if (!world.title.trim()) report(`${world.id} : titre vide`);
    for (const id of duplicates(world.lessonIds)) report(`${world.id} : ${id} listée deux fois`);
    for (const id of world.lessonIds) {
      if (!data.lessons.some((lesson) => lesson.id === id && lesson.worldId === world.id)) {
        report(`${world.id} : leçon inconnue ${id}`);
      }
    }
  }
  for (const lesson of data.lessons) checkLesson(lesson, data, report);

  const used = new Set(
    data.lessons.flatMap((lesson) => lesson.steps.flatMap((step) => ('chartId' in step ? [step.chartId] : []))),
  );
  for (const chart of data.charts) {
    if (chart.kind === 'exercise') {
      if (!used.has(chart.id)) report(`${chart.id} : exercice jamais utilisé`);
      continue;
    }
    if (!SONG_ID.test(chart.id) || !chart.id.startsWith(`${chart.instrument}-`)) {
      report(`${chart.id} : identifiant de chanson invalide`);
    }
    const taught = data.lessons
      .filter((lesson) => lesson.instrument === chart.instrument)
      .map((lesson) => data.teaches[lesson.id] ?? {});
    checkTaught(chart, taught, 'Chanson', report);
  }
  checkProgramme(data, report);
  return errors;
}
