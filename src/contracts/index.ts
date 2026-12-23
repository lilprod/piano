/** Contrats partagés de MusiQuest. Fichier gelé : voir CLAUDE.md. */

export type Instrument = 'piano' | 'guitar';
export type InputSource = 'midi' | 'mic' | 'keyboard' | 'touch';
/** « real » : midi ou mic. « virtual » : keyboard ou touch. */
export type PlayContext = 'real' | 'virtual';

// ---------- Entrées (src/input, src/detection) ----------

export interface NoteEvent {
  type: 'on' | 'off';
  /** 60 = do central. */
  midi: number;
  /** Secondes, horloge AudioContext, latence déjà corrigée. */
  time: number;
  /** 0 à 1. */
  velocity: number;
  source: InputSource;
  /** 0 à 1 ; vaut 1 hors micro. */
  confidence: number;
}

export interface ChordEvent {
  type: 'chord';
  name: ChordName;
  time: number;
  source: InputSource;
  confidence: number;
}

export type PlayerEvent = NoteEvent | ChordEvent;

export type InputErrorCode =
  | 'unsupported'
  | 'permission-denied'
  | 'no-device'
  | 'device-lost'
  | 'unknown';

export interface InputError {
  code: InputErrorCode;
  detail?: string;
}

export interface InputDevice {
  id: string;
  label: string;
}

export interface InputAdapter {
  readonly source: InputSource;
  isSupported(): boolean;
  listDevices(): Promise<InputDevice[]>;
  /** Rejette avec une InputError. */
  start(deviceId?: string): Promise<void>;
  stop(): void;
  subscribe(listener: (event: PlayerEvent) => void): () => void;
  /** Perte de l'appareil en cours de jeu, par exemple. */
  onError(listener: (error: InputError) => void): () => void;
}

/** Relie le clavier et le manche dessinés à l'écran à l'adaptateur tactile. */
export interface TouchAdapter extends InputAdapter {
  press(midi: number, velocity?: number): void;
  release(midi: number): void;
}

export interface TunerReading {
  midi: number;
  /** Écart à la note juste, de -50 à 50. */
  cents: number;
  confidence: number;
}

export interface Tuner {
  start(deviceId?: string): Promise<void>;
  stop(): void;
  subscribe(listener: (reading: TunerReading | null) => void): () => void;
  onError(listener: (error: InputError) => void): () => void;
}

/**
 * Valeurs en mémoire. `Settings.latencyMs` est la version conservée : l'application la recopie
 * ici au démarrage avec `set`, et l'enregistre après `measure`.
 */
export interface LatencyCalibrator {
  /** Renvoie la latence en millisecondes ; rejette si la mesure est trop instable. */
  measure(source: InputSource, deviceId?: string): Promise<number>;
  /** Interrompt la mesure en cours ; sans effet sinon. */
  cancel(): void;
  get(source: InputSource): number;
  set(source: InputSource, latencyMs: number): void;
}

// ---------- Sons (src/audio) ----------

export interface AudioOutput {
  readonly context: AudioContext;
  /** À appeler depuis un geste de l'utilisateur. */
  unlock(): Promise<void>;
  noteOn(instrument: Instrument, midi: number, velocity?: number, time?: number): void;
  noteOff(instrument: Instrument, midi: number, time?: number): void;
  click(accent: boolean, time?: number): void;
  setVolume(volume: number): void;
}

export interface Metronome {
  start(bpm: number, beatsPerBar: number): void;
  /** Prend effet au temps suivant. */
  setTempo(bpm: number): void;
  stop(): void;
  /** beat commence à 0 dans chaque mesure ; time est l'instant sonore, horloge AudioContext. */
  onBeat(listener: (beat: number, time: number) => void): () => void;
}

export interface Recording {
  id: string;
  instrument: Instrument;
  createdAt: string;
  durationSeconds: number;
  /** Temps relatifs au début de l'enregistrement. */
  events: PlayerEvent[];
}

export interface Recorder {
  start(instrument: Instrument): void;
  push(event: PlayerEvent): void;
  stop(): Recording;
  /** onEnd est appelé à la fin naturelle, pas après stopPlayback. */
  play(recording: Recording, onEnd?: () => void): void;
  stopPlayback(): void;
}

// ---------- Contenu (src/content) ----------

export type ChordName = 'C' | 'F' | 'G' | 'D' | 'Em' | 'Am';
/** 1 = mi aigu, 6 = mi grave. */
export type GuitarString = 1 | 2 | 3 | 4 | 5 | 6;

export interface ChartNote {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  hand?: 'left' | 'right';
  /** Piano : 1 = pouce. Guitare : 1 = index, 0 = corde à vide. */
  finger?: 0 | 1 | 2 | 3 | 4 | 5;
  string?: GuitarString;
  fret?: number;
  /** Les notes d'un même accord partagent `chord` et `startBeat`. */
  chord?: ChordName;
}

export interface Chart {
  id: string;
  title: string;
  /** Provenance et justification du domaine public, ou « Exercice original ». */
  origin: string;
  instrument: Instrument;
  kind: 'exercise' | 'song';
  bpm: number;
  beatsPerBar: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** Triées par startBeat. */
  notes: ChartNote[];
}

export type LessonStep =
  | { kind: 'explain'; text: string; highlight?: number[] }
  /** Geste physique, avec auto-vérification par l'élève. */
  | { kind: 'gesture'; text: string; illustration: string; checks: string[] }
  | { kind: 'practice'; chartId: string; mode: 'wait' | 'flow'; speed: number }
  | { kind: 'challenge'; chartId: string; aid: AidLevel };

export interface Lesson {
  id: string;
  worldId: string;
  instrument: Instrument;
  title: string;
  goal: string;
  newSkill: string;
  requires: string[];
  steps: LessonStep[];
  isConcert: boolean;
}

export interface World {
  id: string;
  instrument: Instrument;
  order: number;
  title: string;
  lessonIds: string[];
}

export interface ChordShape {
  name: ChordName;
  /** De la corde 6 à la corde 1 ; null = corde non jouée. */
  frets: (number | null)[];
  fingers: (0 | 1 | 2 | 3 | 4 | null)[];
}

export interface ContentCatalog {
  worlds(instrument: Instrument): World[];
  lesson(id: string): Lesson | undefined;
  chart(id: string): Chart | undefined;
  songs(instrument: Instrument): Chart[];
  chordShape(name: ChordName): ChordShape | undefined;
}

// ---------- Moteur (src/engine) et rendu (src/render) ----------

/** full : tout défile. partial : sans doigtés. score : partition ou tablature fixe. memory : rien. */
export type AidLevel = 'full' | 'partial' | 'score' | 'memory';
export type Judgement = 'perfect' | 'good' | 'ok' | 'miss';

export interface RunOptions {
  mode: 'wait' | 'flow';
  /** 0.5 à 1. */
  speed: number;
  aid: AidLevel;
  source: InputSource;
  loop?: { fromBeat: number; toBeat: number };
}

export interface NoteResult {
  noteId: string;
  judgement: Judgement;
  /** Négatif = trop tôt ; null = note manquée. */
  offsetMs: number | null;
}

export interface EngineState {
  status: 'idle' | 'countdown' | 'running' | 'waiting' | 'paused' | 'finished';
  beat: number;
  combo: number;
  accuracy: number;
  results: ReadonlyMap<string, NoteResult>;
}

export interface RunResult {
  chartId: string;
  instrument: Instrument;
  context: PlayContext;
  /** En mode wait, les étoiles ne comptent pas : la précision y est toujours d'au moins 60 %. */
  mode: RunOptions['mode'];
  aid: AidLevel;
  speed: number;
  accuracy: number;
  stars: 0 | 1 | 2 | 3;
  maxCombo: number;
  perNote: NoteResult[];
}

/** Moteur pur : le temps lui est fourni, il ne lit aucune horloge. */
export interface GameEngine {
  start(chart: Chart, options: RunOptions, time: number): void;
  handle(event: PlayerEvent): void;
  tick(time: number): EngineState;
  pause(time: number): void;
  resume(time: number): void;
  result(): RunResult | null;
}

export type RendererOptions = Partial<
  Pick<Settings, 'leftHanded' | 'noteNames' | 'reducedMotion'>
>;

/** L'instrument est donné à la création, car `chart` est null en jeu libre. */
export type CreateRenderer = (instrument: Instrument, options?: RendererOptions) => StageRenderer;

export interface StageView {
  /** Note la plus grave à montrer au piano (jeu libre sur petit écran) ; null = automatique. */
  lowMidi?: number | null;
  /** Passage répété, à mettre en évidence ; null = aucun. */
  loop?: { fromBeat: number; toBeat: number } | null;
}

export interface StageRenderer {
  mount(canvas: HTMLCanvasElement, chart: Chart | null): void;
  /** Chart null et state null : jeu libre, seul l'instrument est dessiné. */
  draw(state: EngineState | null, aid: AidLevel, pressed: ReadonlySet<number>): void;
  resize(width: number, height: number, pixelRatio: number): void;
  /** Réglages de vue ; un champ absent ne change rien. */
  setView(view: StageView): void;
  /** Note sous un point du canvas, pour le jeu tactile. */
  hitTest(x: number, y: number): number | null;
  destroy(): void;
}

// ---------- Progression (src/progress) ----------

export interface LessonProgress {
  lessonId: string;
  stars: { virtual: 0 | 1 | 2 | 3; real: 0 | 1 | 2 | 3 };
  completedAt?: string;
}

export interface Profile {
  schemaVersion: number;
  instrument: Instrument;
  xp: number;
  level: number;
  streak: { days: number; lastDay: string | null; jokerUsedWeek: string | null };
  badges: string[];
  /** Clé : identifiant de leçon, ou de chanson (étoiles seulement, sans completedAt). */
  lessons: Record<string, LessonProgress>;
}

export interface Settings {
  noteNames: 'solfege' | 'letters';
  volume: number;
  reducedMotion: boolean;
  leftHanded: boolean;
  preferredSource: InputSource | null;
  latencyMs: Partial<Record<InputSource, number>>;
}

export interface RunReward {
  xpGained: number;
  newBadges: string[];
  unlockedLessonIds: string[];
}

export interface ProgressStore {
  load(): Promise<{ profile: Profile; settings: Settings }>;
  /** Faux si le stockage est indisponible : les progrès seront perdus. À lire après `load`. */
  isPersistent(): boolean;
  setInstrument(instrument: Instrument): Promise<void>;
  /**
   * `chart` est le morceau joué : la révision y retrouve les notes ratées, même s'il n'est pas
   * dans le catalogue. lessonId est absent pour une chanson ou un mini-jeu.
   */
  recordRun(result: RunResult, chart: Chart, lessonId?: string): Promise<RunReward>;
  saveSettings(settings: Settings): Promise<void>;
  isUnlocked(lessonId: string): boolean;
  /** Exercice construit à partir des notes et accords les plus ratés. */
  reviewChart(instrument: Instrument): Chart | null;
  dailyChallenge(instrument: Instrument, day: string): Chart;
  saveRecording(recording: Recording): Promise<void>;
  listRecordings(): Promise<Recording[]>;
  deleteRecording(id: string): Promise<void>;
  exportData(): Promise<string>;
  /** Rejette sans rien modifier si les données sont invalides. */
  importData(json: string): Promise<void>;
}
