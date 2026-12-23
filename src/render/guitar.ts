/** Guitare : tablature défilante (ou fixe) au-dessus du manche. */
import type { AidLevel, ChartNote, ChordName, EngineState, Judgement } from '../contracts';
import { CanvasRenderer } from './base';
import {
  OPEN_STRINGS,
  centerX,
  columnX,
  lowestPosition,
  positionAt,
  positionOf,
  stringY,
  type Neck,
  type Position,
} from './fretboard';
import { dueNotes, recentResults } from './marks';
import { chordLabel, noteName } from './names';
import { DIMMED, forEachBound, forEachShown } from './passage';
import { disc, judgementColor, judgementMark, line, repeatSign, roundedRect, type Ctx } from './shapes';
import { paintTabPage } from './tabPage';

/** Temps du morceau visibles après le repère de lecture. */
const BEATS_AHEAD = 4;
/** Sous cette hauteur (téléphone à l'horizontale), la scène passe en disposition serrée. */
const COMPACT_HEIGHT = 300;
const LABEL_WIDTH = 34;
const INLAYS = [3, 5, 7, 9, 12];

export class GuitarRenderer extends CanvasRenderer {
  private neck: Neck | null = null;
  private numbersHeight = 18;
  /** Dernière position touchée pour chaque hauteur : la même note existe sur plusieurs cordes. */
  private touched = new Map<number, Position>();

  protected layout(): void {
    const highest = this.timeline.notes.reduce((max, note) => Math.max(max, positionOf(note)?.fret ?? 0), 0);
    const fit = Math.min(12, Math.max(4, Math.floor(this.width / 56) - 1));
    const frets = Math.max(fit, highest);
    const compact = this.height < COMPACT_HEIGHT;
    this.numbersHeight = compact ? 14 : 18;
    const room = Math.max(0, this.height - this.numbersHeight);
    let height: number;
    if (!this.chart) height = Math.min(384, room);
    else if (compact) {
      // La tablature prend juste ce qu'il lui faut : le manche, où l'on joue, a le reste.
      const tab = this.chordHeader() + this.compactSpacing() * 5 + 18;
      height = Math.max(room * 0.4, room - tab);
    } else {
      // Avec un morceau, la tablature garde de quoi rester lisible même sur une scène basse.
      const tabMinimum = Math.min(110, this.height * 0.5);
      height = Math.min(330, room - tabMinimum, Math.max(this.height * 0.48, Math.min(264, this.height * 0.6)));
    }
    this.neck = {
      top: room - height,
      width: this.width,
      rowHeight: height / 6,
      columnWidth: this.width / (frets + 1),
      frets,
      leftHanded: this.leftHanded,
    };
  }

  /** Place du nom des accords au-dessus de la tablature, en disposition serrée. */
  private chordHeader(): number {
    return this.timeline.notes.some((note) => note.chord) ? 16 : 0;
  }

  private compactSpacing(): number {
    return Math.min(16, Math.max(11, this.height * 0.065));
  }

  protected locate(x: number, y: number): number | null {
    const position = this.neck && positionAt(this.neck, x, y);
    if (!position) return null;
    const midi = OPEN_STRINGS[position.string - 1] + position.fret;
    this.touched.set(midi, position);
    return midi;
  }

  override destroy(): void {
    super.destroy();
    this.touched.clear();
    this.neck = null;
  }

  protected paint(ctx: Ctx, state: EngineState | null, aid: AidLevel, pressed: ReadonlySet<number>): void {
    const neck = this.neck;
    if (!neck) return;
    const guided = this.chart !== null && (aid === 'full' || aid === 'partial');
    const score = this.chart !== null && aid === 'score';
    if (guided) this.paintScrollingTab(ctx, neck, state, aid);
    if (score) {
      const page = {
        ctx,
        theme: this.theme,
        timeline: this.timeline,
        state,
        passage: this.loop,
        beat: this.viewBeat(state),
        barBeats: this.chart!.beatsPerBar,
        width: this.width,
        height: neck.top,
        font: (size: number) => this.font(size),
      };
      paintTabPage(page, this.noteNames);
    }
    this.paintNeck(ctx, neck, aid);
    if (guided) this.paintTargets(ctx, neck, state, aid);
    this.paintPressed(ctx, neck, state, pressed);
    if (!guided && !score) this.paintNeckMarks(ctx, neck, state, aid);
    // Sur la tablature fixe, le décompte reste en haut pour laisser lire les premières notes.
    if (score) this.countdown(ctx, state, this.width / 2, 22, 32, this.theme.ink);
    else this.countdown(ctx, state, this.width / 2, neck.top / 2, Math.min(96, neck.top * 0.4), this.theme.stageText);
  }

  private paintScrollingTab(ctx: Ctx, neck: Neck, state: EngineState | null, aid: AidLevel): void {
    const { theme } = this;
    const compact = this.height < COMPACT_HEIGHT;
    let spacing: number;
    let radius: number;
    let top: number;
    if (compact) {
      const header = this.chordHeader();
      spacing = Math.max(1, Math.min(this.compactSpacing(), (neck.top - header - 18) / 5));
      // Les pastilles débordent un peu sur les lignes voisines : leur chiffre reste lisible.
      radius = Math.max(8, spacing * 0.52);
      top = header + Math.max(radius, (neck.top - header - spacing * 5) / 2);
    } else {
      const header = Math.min(26, neck.top * 0.2);
      // Cinq intervalles, et la place des pastilles de la première et de la dernière ligne.
      spacing = Math.max(1, Math.min(36, (neck.top - header) / 6));
      radius = Math.max(5, Math.min(16, spacing * 0.48));
      top = header + Math.max(0, (neck.top - header - spacing * 5) / 2);
    }
    const lineY = (string: number) => top + (string - 1) * spacing;
    const playX = LABEL_WIDTH + Math.max(28, this.width * 0.12);
    const perBeat = (this.width - playX) / BEATS_AHEAD;
    const beat = this.viewBeat(state);
    const xOf = (at: number) => playX + (at - beat) * perBeat;

    ctx.lineWidth = 1;
    ctx.strokeStyle = theme.stageLine;
    for (let string = 1; string <= 6; string += 1) line(ctx, LABEL_WIDTH, lineY(string), this.width, lineY(string));
    const bar = this.chart?.beatsPerBar ?? 4;
    for (let at = Math.ceil(beat / bar) * bar; xOf(at) < this.width; at += bar) {
      // La barre précède la note du premier temps.
      const x = xOf(at) - radius - 4;
      if (x > LABEL_WIDTH) line(ctx, x, lineY(1), x, lineY(6));
    }
    const from = beat - (playX - LABEL_WIDTH) / perBeat;
    const cross = { from: lineY(1) - 3, to: lineY(6) + 3, dots: [lineY(2) + spacing / 2, lineY(4) + spacing / 2] };
    forEachBound(from, beat + BEATS_AHEAD, this.loop, this.playing(state), (at, side) => {
      // Comme les barres de mesure, la reprise précède la note du temps où elle tombe.
      const x = xOf(at) - radius - 4;
      if (x > LABEL_WIDTH) repeatSign(ctx, x, side === 'start' ? 1 : -1, cross, theme.stageText);
    });
    ctx.strokeStyle = theme.hitLine;
    ctx.lineWidth = 4;
    line(ctx, playX, lineY(1) - radius, playX, lineY(6) + radius);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.stageTextMuted;
    ctx.font = this.font(Math.min(14, Math.max(10, spacing * 0.8)));
    OPEN_STRINGS.forEach((midi, index) => {
      ctx.fillText(noteName(midi, this.noteNames), LABEL_WIDTH / 2, lineY(index + 1));
    });

    this.paintTabNotes(ctx, state, aid, {
      from,
      to: beat + BEATS_AHEAD,
      xOf,
      lineY,
      perBeat,
      radius,
    });

    // Un signe par corde : le plus récent.
    const latest = new Map<number, Judgement>();
    recentResults(this.timeline, state, (note, result) => {
      const position = positionOf(note);
      if (position) latest.set(position.string, result.judgement);
    });
    for (const [string, judgement] of latest) {
      const x = playX - radius - 12;
      const y = lineY(string);
      disc(ctx, x, y, radius * 0.9);
      ctx.fillStyle = theme.stageBg;
      ctx.fill();
      judgementMark(ctx, judgement, x, y, radius * 0.7, judgementColor(theme, judgement));
    }
  }

  /** Les traînes et les pastilles se remplissent en un tracé chacune, puis viennent les textes. */
  private paintTabNotes(
    ctx: Ctx,
    state: EngineState | null,
    aid: AidLevel,
    view: {
      from: number;
      to: number;
      xOf(beat: number): number;
      lineY(string: number): number;
      perBeat: number;
      radius: number;
    },
  ): void {
    const { theme } = this;
    const { xOf, lineY, perBeat, radius } = view;
    type Dot = { note: ChartNote; position: Position; x: number; y: number };
    const pending: Dot[] = [];
    const judged: Dot[] = [];
    const outside: Dot[] = [];
    const chords: { name: ChordName; x: number; dimmed: boolean }[] = [];
    let chordBeat = Number.NaN;
    let chordX = -Infinity;
    /** Dernière pastille par corde : des notes superposées ne sont pas redessinées. */
    const lastX = new Map<number, number>();

    forEachShown(this.timeline, view.from, view.to, this.loop, this.playing(state), (note, at, dimmed, repeat) => {
      const position = positionOf(note);
      if (!position) return;
      const x = xOf(at);
      if (x < LABEL_WIDTH + radius) return;
      if (note.chord && at !== chordBeat && x - chordX >= 24) {
        chordBeat = at;
        chordX = x;
        chords.push({ name: note.chord, x, dimmed });
      }
      const previous = lastX.get(position.string);
      if (previous !== undefined && x - previous < radius) return;
      lastX.set(position.string, x);
      const list = dimmed ? outside : !repeat && state?.results.has(note.id) ? judged : pending;
      list.push({ note, position, x, y: lineY(position.string) });
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = this.font(15);
    ctx.fillStyle = theme.stageText;
    const chordY = lineY(1) - radius - (this.height < COMPACT_HEIGHT ? 7 : 10);
    for (const chord of chords) {
      ctx.globalAlpha = chord.dimmed ? DIMMED : 1;
      ctx.fillText(chordLabel(chord.name, this.noteNames), chord.x, chordY);
    }

    for (const dots of [outside, judged, pending]) {
      if (dots.length === 0) continue;
      const alpha = dots === outside ? DIMMED : dots === judged ? 0.35 : 1;
      ctx.fillStyle = theme.handRight;
      ctx.globalAlpha = alpha * 0.55;
      ctx.beginPath();
      for (const { note, x, y } of dots) {
        const tail = note.durationBeats * perBeat - radius * 2 - 6;
        if (tail > 0) ctx.rect(x + radius, y - radius * 0.25, tail, radius * 0.5);
      }
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (const { x, y } of dots) {
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.fillStyle = theme.onHand;
      ctx.font = this.font(radius * 1.25);
      for (const { position, x, y } of dots) ctx.fillText(String(position.fret), x, y);
      if (aid === 'full' && radius >= 8 && dots !== outside) {
        ctx.fillStyle = theme.stageText;
        ctx.font = this.font(Math.max(10, radius * 0.9));
        for (const { note, x, y } of dots) {
          if (note.finger) ctx.fillText(String(note.finger), x + radius + 6, y - radius * 0.6);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  private paintNeck(ctx: Ctx, neck: Neck, aid: AidLevel): void {
    const { theme } = this;
    const height = neck.rowHeight * 6;
    const nutX = columnX(neck, 0) + (neck.leftHanded ? 0 : neck.columnWidth);

    ctx.fillStyle = theme.fretboard;
    ctx.fillRect(0, neck.top, neck.width, height);
    ctx.fillStyle = theme.stageLane;
    ctx.fillRect(columnX(neck, 0), neck.top, neck.columnWidth, height);

    ctx.fillStyle = theme.inlay;
    ctx.globalAlpha = 0.35;
    for (const fret of INLAYS) {
      if (fret > neck.frets) break;
      const dots = fret === 12 ? [2, 4] : [3];
      for (const row of dots) {
        disc(ctx, centerX(neck, fret), neck.top + row * neck.rowHeight, Math.min(8, neck.rowHeight * 0.25));
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = theme.fret;
    ctx.lineWidth = 2;
    for (let fret = 1; fret <= neck.frets; fret += 1) {
      const x = columnX(neck, fret) + (neck.leftHanded ? 0 : neck.columnWidth);
      line(ctx, x, neck.top, x, neck.top + height);
    }
    ctx.lineWidth = 7;
    line(ctx, nutX, neck.top, nutX, neck.top + height);

    ctx.strokeStyle = theme.string;
    for (let string = 1; string <= 6; string += 1) {
      // Les cordes graves sont plus épaisses, comme sur l'instrument.
      ctx.lineWidth = 1 + (string - 1) * 0.6;
      line(ctx, 0, stringY(neck, string), neck.width, stringY(neck, string));
    }

    const labels = this.chart === null || aid !== 'memory';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = this.font(12);
    ctx.fillStyle = theme.stageTextMuted;
    for (let fret = 1; fret <= neck.frets; fret += 1) {
      ctx.fillText(String(fret), centerX(neck, fret), neck.top + height + this.numbersHeight / 2);
    }
    if (!labels) return;
    ctx.fillStyle = theme.stageText;
    // Au-dessus de la corde ; dessus quand les rangées sont trop serrées.
    const lift = neck.rowHeight >= 30 ? neck.rowHeight * 0.22 : 0;
    const size = Math.min(12, Math.max(10, neck.rowHeight * 0.65));
    ctx.font = this.font(size);
    OPEN_STRINGS.forEach((midi, index) => {
      const x = centerX(neck, 0);
      const y = stringY(neck, index + 1) - lift;
      if (lift === 0) {
        // Comme sur une tablature imprimée, le nom interrompt la corde.
        ctx.fillStyle = theme.stageLane;
        ctx.fillRect(x - size, y - size / 2, size * 2, size);
        ctx.fillStyle = theme.stageText;
      }
      ctx.fillText(noteName(midi, this.noteNames), x, y);
    });
  }

  private markerRadius(neck: Neck): number {
    // Sur des rangées serrées, le repère déborde un peu pour garder un texte lisible.
    const fit = Math.max(neck.rowHeight * 0.45, Math.min(9, neck.rowHeight * 0.65));
    return Math.min(17, fit, neck.columnWidth * 0.4);
  }

  private paintTargets(ctx: Ctx, neck: Neck, state: EngineState | null, aid: AidLevel): void {
    const due = dueNotes(this.timeline, state, this.loop);
    const radius = this.markerRadius(neck);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const note of due) {
      const position = positionOf(note);
      if (!position || position.fret > neck.frets) continue;
      const x = centerX(neck, position.fret);
      const y = stringY(neck, position.string);
      disc(ctx, x, y, radius);
      ctx.fillStyle = this.theme.keyTarget;
      ctx.fill();
      ctx.strokeStyle = this.theme.stageText;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Corde à vide : le nom de la corde, que le repère recouvre ; sinon le doigt.
      const label = position.fret === 0 ? noteName(note.midi, this.noteNames) : aid === 'full' && note.finger;
      if (label) {
        ctx.fillStyle = this.theme.keyLabel;
        ctx.font = this.font(Math.max(10, radius * (position.fret === 0 ? 0.85 : 1.3)));
        ctx.fillText(String(label), x, y);
      }
    }
    this.paintMutedStrings(ctx, neck, due);
  }

  /** Accord attendu : une croix sur les cordes à ne pas jouer. */
  private paintMutedStrings(ctx: Ctx, neck: Neck, due: ChartNote[]): void {
    const first = due.find((note) => note.chord);
    if (!first) return;
    const played = new Set<number>();
    this.timeline.forEachIn(first.startBeat, first.startBeat + 1e-3, (note) => {
      const position = positionOf(note);
      if (position && note.startBeat === first.startBeat) played.add(position.string);
    });
    for (let string = 1; string <= 6; string += 1) {
      if (played.has(string)) continue;
      // À côté du nom de la corde, pour ne pas le recouvrir.
      const x = centerX(neck, 0) + neck.columnWidth * 0.32;
      judgementMark(ctx, 'miss', x, stringY(neck, string), this.markerRadius(neck) * 0.5, this.theme.stageText);
    }
  }

  private pressedPosition(midi: number, neck: Neck, beat: number): Position | null {
    const touched = this.touched.get(midi);
    if (touched) return touched;
    // Sinon la position demandée par le morceau à cet endroit, à défaut la plus proche du sillet.
    const notes = this.timeline.notes;
    for (let i = this.timeline.indexFrom(beat - 0.5); i < notes.length && notes[i].startBeat < beat + 1; i += 1) {
      if (notes[i].midi === midi) return positionOf(notes[i]);
    }
    const lowest = lowestPosition(midi);
    return lowest && lowest.fret <= neck.frets ? lowest : null;
  }

  private paintPressed(ctx: Ctx, neck: Neck, state: EngineState | null, pressed: ReadonlySet<number>): void {
    const radius = this.markerRadius(neck);
    // Le lieu d'un toucher ne vaut que tant que la note est tenue : un accord joué ensuite au
    // bouton doit s'afficher à sa place, pas là où le doigt était passé.
    for (const midi of this.touched.keys()) {
      if (!pressed.has(midi)) this.touched.delete(midi);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const midi of pressed) {
      const position = this.pressedPosition(midi, neck, state?.beat ?? 0);
      if (!position || position.fret > neck.frets) continue;
      const x = centerX(neck, position.fret);
      const y = stringY(neck, position.string);
      roundedRect(ctx, x - radius, y - radius, radius * 2, radius * 2, radius * 0.35);
      ctx.fillStyle = this.theme.keyPressed;
      ctx.fill();
      ctx.strokeStyle = this.theme.stageText;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = this.theme.keyLabel;
      ctx.font = this.font(Math.max(10, radius * 0.85));
      ctx.fillText(noteName(midi, this.noteNames), x, y);
    }
  }

  /** Sans tablature défilante, les jugements s'affichent sur le manche. */
  private paintNeckMarks(ctx: Ctx, neck: Neck, state: EngineState | null, aid: AidLevel): void {
    recentResults(this.timeline, state, (note, result) => {
      const position = positionOf(note);
      // Sans notes à l'écran, signaler un raté reviendrait à montrer la note attendue.
      if (!position || position.fret > neck.frets || (aid === 'memory' && result.judgement === 'miss')) return;
      const r = this.markerRadius(neck) * 0.75;
      const x = centerX(neck, position.fret);
      const y = stringY(neck, position.string);
      disc(ctx, x, y, r * 1.35);
      ctx.fillStyle = this.theme.stageBg;
      ctx.fill();
      judgementMark(ctx, result.judgement, x, y, r, judgementColor(this.theme, result.judgement));
    });
  }
}
