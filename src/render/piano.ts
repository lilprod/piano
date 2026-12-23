/** Piano : notes tombantes (ou partition fixe) au-dessus du clavier. */
import type { AidLevel, ChartNote, EngineState, NoteResult } from '../contracts';
import { CanvasRenderer } from './base';
import { keyAt, keyRange, layoutKeyboard, type Key, type KeyboardLayout } from './keyboard';
import { dueNotes, recentResults } from './marks';
import { noteName } from './names';
import { DIMMED, forEachBound, forEachShown } from './passage';
import { paintStaffPage } from './staff';
import { disc, judgementColor, judgementMark, line, repeatSign, roundedRect, traceHand, type Ctx } from './shapes';

/** Temps du morceau visibles au-dessus du clavier. */
const BEATS_AHEAD = 4;
/** Noms affichés au plus pour les notes jouées hors du clavier, de chaque côté. */
const OFF_NAMES = 4;

const handOf = (note: ChartNote): 'left' | 'right' => note.hand ?? (note.midi < 60 ? 'left' : 'right');

export class PianoRenderer extends CanvasRenderer {
  private keyboard: KeyboardLayout | null = null;

  protected layout(): void {
    const range = keyRange(this.timeline.notes.map((note) => note.midi), this.width, this.lowMidi);
    const whiteWidth = this.width / (range[1] - range[0] + 1);
    const share = this.chart ? 0.3 : 0.75;
    const height = Math.min(
      this.height,
      Math.max(88, Math.min(this.height * share, whiteWidth * 4.5, this.chart ? 200 : 320)),
    );
    this.keyboard = layoutKeyboard(range, this.width, this.height - height, height);
  }

  protected locate(x: number, y: number): number | null {
    return this.keyboard ? keyAt(this.keyboard, x, y) : null;
  }

  protected paint(ctx: Ctx, state: EngineState | null, aid: AidLevel, pressed: ReadonlySet<number>): void {
    const keyboard = this.keyboard;
    if (!keyboard) return;
    const falling = this.chart !== null && (aid === 'full' || aid === 'partial');
    const score = this.chart !== null && aid === 'score';
    if (falling) this.paintFalling(ctx, keyboard, state, aid);
    if (score) {
      paintStaffPage({
        ctx,
        theme: this.theme,
        timeline: this.timeline,
        state,
        passage: this.loop,
        beat: this.viewBeat(state),
        barBeats: this.chart!.beatsPerBar,
        width: this.width,
        height: keyboard.top,
        font: (size) => this.font(size),
      });
    }
    this.paintKeyboard(ctx, keyboard, aid, pressed);
    if (falling) {
      for (const note of dueNotes(this.timeline, state, this.loop)) this.paintTarget(ctx, keyboard, note, aid);
    }
    // Sur la partition, les jugements sont écrits au-dessus de la portée.
    if (!score) this.paintMarks(ctx, keyboard, state, aid);
    this.paintOffKeyboard(ctx, keyboard, pressed);
    // Sur la partition, le décompte reste en haut pour laisser lire les premières notes.
    if (score) this.countdown(ctx, state, this.width / 2, 22, 32, this.theme.ink);
    else this.countdown(ctx, state, this.width / 2, keyboard.top / 2, Math.min(96, keyboard.top * 0.3), this.theme.stageText);
  }

  private paintFalling(ctx: Ctx, keyboard: KeyboardLayout, state: EngineState | null, aid: AidLevel): void {
    const { theme, chart } = this;
    const hitY = keyboard.top;
    const perBeat = hitY / BEATS_AHEAD;
    const beat = this.viewBeat(state);
    const yOf = (at: number) => hitY - (at - beat) * perBeat;

    // Couloirs des touches noires, puis barres de mesure.
    ctx.fillStyle = theme.stageLane;
    for (const key of keyboard.black) ctx.fillRect(key.x, 0, key.width, hitY);
    ctx.strokeStyle = theme.stageLine;
    ctx.lineWidth = 1;
    for (const key of keyboard.white) {
      if (key.midi % 12 === 0 || key.midi % 12 === 5) line(ctx, key.x, 0, key.x, hitY);
    }
    const bar = chart?.beatsPerBar ?? 4;
    for (let at = Math.ceil(beat / bar) * bar; at < beat + BEATS_AHEAD; at += bar) {
      line(ctx, 0, yOf(at), this.width, yOf(at));
    }

    this.paintNotes(ctx, keyboard, state, aid, beat, yOf, perBeat);
    this.paintBounds(ctx, state, beat, yOf);

    ctx.strokeStyle = theme.hitLine;
    ctx.lineWidth = 4;
    line(ctx, 0, hitY - 2, this.width, hitY - 2);
  }

  private paintBounds(ctx: Ctx, state: EngineState | null, beat: number, yOf: (beat: number) => number): void {
    const dots = [14, 28, this.width - 28, this.width - 14];
    forEachBound(beat, beat + BEATS_AHEAD, this.loop, this.playing(state), (at, side) => {
      const cross = { from: 0, to: this.width, dots, rising: true };
      // Le temps monte : le passage est au-dessus de son début, sous sa fin.
      repeatSign(ctx, yOf(at), side === 'start' ? -1 : 1, cross, this.theme.stageText);
    });
  }

  /** Les barres de même style se remplissent en un seul tracé, puis viennent les textes. */
  private paintNotes(
    ctx: Ctx,
    keyboard: KeyboardLayout,
    state: EngineState | null,
    aid: AidLevel,
    beat: number,
    yOf: (beat: number) => number,
    perBeat: number,
  ): void {
    const { theme } = this;
    type Box = { x: number; top: number; width: number; bottom: number };
    type Batch = { hand: 'left' | 'right'; alpha: number; missed: boolean; boxes: Box[] };
    const bars = new Map<string, Batch>();
    const labels: { note: ChartNote; x: number; bottom: number; size: number; height: number }[] = [];
    /** Dernière barre de chaque touche. */
    const below = new Map<number, Box>();

    forEachShown(this.timeline, beat, beat + BEATS_AHEAD, this.loop, this.playing(state), (note, at, dimmed, repeat) => {
      const key = keyboard.keys.get(note.midi);
      if (!key) return;
      const bottom = yOf(at);
      const height = Math.max(6, note.durationBeats * perBeat - 3);
      // Sur une touche, deux barres qui se recouvrent n'en font qu'une : un tracé, un nom.
      const previous = below.get(note.midi);
      if (previous && bottom > previous.top) {
        previous.top = Math.min(previous.top, bottom - height);
        return;
      }
      const hand = handOf(note);
      const width = Math.max(4, key.width * (key.black ? 0.95 : 0.72));
      const x = key.x + (key.width - width) / 2;
      const result = dimmed || repeat ? undefined : state?.results.get(note.id);
      const missed = result?.judgement === 'miss';
      const alpha = dimmed ? DIMMED : result ? 0.35 : 1;
      const style = `${hand}${alpha}${missed}`;
      let batch = bars.get(style);
      if (!batch) bars.set(style, (batch = { hand, alpha, missed, boxes: [] }));
      const box = { x, top: bottom - height, width, bottom };
      batch.boxes.push(box);
      below.set(note.midi, box);

      // Les textes coûtent cher : seulement quand ils sont lisibles, et pas hors du passage.
      const size = Math.min(18, width * 0.55);
      if (!dimmed && size >= 8 && height >= size + 4) labels.push({ note, x: x + width / 2, bottom, size, height });
    });

    for (const { hand, alpha, missed, boxes } of bars.values()) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (const { x, top, width, bottom } of boxes) traceHand(ctx, hand, x, top, width, bottom - top);
      ctx.fillStyle = hand === 'left' ? theme.handLeft : theme.handRight;
      ctx.fill();
      if (missed) {
        ctx.strokeStyle = theme.judgeMiss;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.onHand;
    let fontSize = 0;
    for (const { note, x, bottom, size, height } of labels) {
      if (size !== fontSize) {
        fontSize = size;
        ctx.font = this.font(size);
      }
      const labelY = bottom - size * 0.9;
      ctx.fillText(noteName(note.midi, this.noteNames), x, labelY);
      if (aid === 'full' && note.finger !== undefined && height >= size * 2.4) {
        ctx.fillText(String(note.finger), x, labelY - size * 1.2);
      }
    }
  }

  private paintKeyboard(ctx: Ctx, keyboard: KeyboardLayout, aid: AidLevel, pressed: ReadonlySet<number>): void {
    const { theme } = this;
    const { top, height, blackHeight } = keyboard;
    const labels = this.chart === null || aid !== 'memory';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    const paintKey = (key: Key, keyHeight: number) => {
      const down = pressed.has(key.midi);
      roundedRect(ctx, key.x + 0.5, top, key.width - 1, keyHeight, Math.min(6, key.width * 0.12));
      ctx.fillStyle = down ? theme.keyPressed : key.black ? theme.keyBlack : theme.keyWhite;
      ctx.fill();
      ctx.strokeStyle = key.black && down ? theme.keyLabelOnBlack : theme.keyWhiteEdge;
      ctx.lineWidth = down ? 3 : 1;
      ctx.stroke();
      if (down) {
        // Barre au bas de la touche enfoncée : visible sans la couleur.
        ctx.fillStyle = theme.keyLabel;
        ctx.fillRect(key.x + key.width * 0.2, top + keyHeight - 8, key.width * 0.6, 4);
      }
      const size = Math.min(16, key.width * (key.black ? 0.45 : 0.34));
      if (!labels || size < 8 || (key.black && !down)) return;
      ctx.font = this.font(size);
      ctx.fillStyle = key.black && !down ? theme.keyLabelOnBlack : theme.keyLabel;
      ctx.fillText(noteName(key.midi, this.noteNames), key.x + key.width / 2, top + keyHeight - 14);
    };

    for (const key of keyboard.white) paintKey(key, height);
    for (const key of keyboard.black) paintKey(key, blackHeight);
  }

  /** Repère sur la touche attendue : rond pour la main droite, losange pour la gauche. */
  private paintTarget(ctx: Ctx, keyboard: KeyboardLayout, note: ChartNote, aid: AidLevel): void {
    const key = keyboard.keys.get(note.midi);
    if (!key) return;
    const r = Math.min(key.width * (key.black ? 0.45 : 0.34), 16);
    const x = key.x + key.width / 2;
    const y = keyboard.top + (key.black ? keyboard.blackHeight * 0.7 : keyboard.height * 0.72);
    if (handOf(note) === 'left') {
      ctx.beginPath();
      traceHand(ctx, 'left', x - r, y - r, r * 2, r * 2);
    } else {
      disc(ctx, x, y, r);
    }
    ctx.fillStyle = this.theme.keyTarget;
    ctx.fill();
    ctx.strokeStyle = this.theme.keyLabel;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (aid === 'full' && note.finger !== undefined) {
      ctx.fillStyle = this.theme.keyLabel;
      ctx.font = this.font(r * 1.3);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(note.finger), x, y);
    }
  }

  /** Note jouée au-delà du clavier affiché : au bord, une flèche de ce côté et son nom. */
  private paintOffKeyboard(ctx: Ctx, keyboard: KeyboardLayout, pressed: ReadonlySet<number>): void {
    const off = [...pressed].filter((midi) => !keyboard.keys.has(midi)).sort((a, b) => a - b);
    if (off.length === 0) return;
    const first = keyboard.white[0].midi;
    for (const side of [-1, 1] as const) {
      const names = new Set(
        off.filter((midi) => (midi < first) === (side < 0)).map((midi) => noteName(midi, this.noteNames)),
      );
      if (names.size === 0) continue;
      const text = [...names].slice(0, OFF_NAMES).join(' ') + (names.size > OFF_NAMES ? ' …' : '');
      const size = 18;
      const arrow = 24;
      // Largeur estimée : assez pour la police du jeu.
      const width = Math.min(this.width - 8, arrow + text.length * size * 0.65 + 24);
      const height = 34;
      const x = side < 0 ? 4 : this.width - 4 - width;
      const y = Math.max(4, keyboard.top - height - 6);
      const middle = y + height / 2;

      roundedRect(ctx, x, y, width, height, 8);
      ctx.fillStyle = this.theme.keyPressed;
      ctx.fill();
      ctx.strokeStyle = this.theme.keyLabel;
      ctx.lineWidth = 2;
      ctx.stroke();

      // La flèche est du côté du bord et pointe vers lui.
      const tip = side < 0 ? x + 8 : x + width - 8;
      ctx.lineWidth = 4;
      line(ctx, tip, middle, tip - side * arrow, middle);
      ctx.beginPath();
      ctx.moveTo(tip - side * 9, middle - 8);
      ctx.lineTo(tip, middle);
      ctx.lineTo(tip - side * 9, middle + 8);
      ctx.stroke();

      ctx.fillStyle = this.theme.keyLabel;
      ctx.font = this.font(size);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + width / 2 - side * (arrow / 2 + 2), middle);
    }
  }

  private paintMarks(ctx: Ctx, keyboard: KeyboardLayout, state: EngineState | null, aid: AidLevel): void {
    // Un signe par touche : le plus récent.
    const latest = new Map<number, { note: ChartNote; result: NoteResult; age: number }>();
    recentResults(this.timeline, state, (note, result, age) => latest.set(note.midi, { note, result, age }));
    for (const { note, result, age } of latest.values()) {
      const key = keyboard.keys.get(note.midi);
      // Sans notes à l'écran, signaler un raté reviendrait à montrer la note attendue.
      if (!key || (aid === 'memory' && result.judgement === 'miss')) continue;
      const r = Math.min(16, Math.max(7, key.width * 0.3));
      const rise = this.reducedMotion ? 0 : age * 24;
      const x = key.x + key.width / 2;
      const y = keyboard.top - r - 6 - rise;
      ctx.globalAlpha = this.reducedMotion ? 1 : 1 - age * 0.6;
      disc(ctx, x, y, r * 1.35);
      ctx.fillStyle = this.theme.stageBg;
      ctx.fill();
      judgementMark(ctx, result.judgement, x, y, r, judgementColor(this.theme, result.judgement));
      ctx.globalAlpha = 1;
    }
  }
}
