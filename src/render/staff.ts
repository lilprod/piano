/** Partition fixe pour le piano : clé de sol, clé de fa, ou les deux. */
import type { ChartNote, EngineState } from '../contracts';
import { BOTTOM_STEP, figureFor, restsIn, staffStep, type Figure } from './notation';
import { PAGE_MARGIN, layoutPage, type Page, type Row } from './page';
import { DIMMED, isOutside, type Passage } from './passage';
import { disc, judgementMark, line, repeatSign, type Ctx } from './shapes';
import type { Theme } from './theme';
import type { Timeline } from './timeline';

type Clef = 'treble' | 'bass';

const clefOf = (note: ChartNote): Clef =>
  (note.hand ?? (note.midi < 60 ? 'left' : 'right')) === 'left' ? 'bass' : 'treble';

export interface PagePaint {
  ctx: Ctx;
  theme: Theme;
  timeline: Timeline;
  state: EngineState | null;
  /** Passage répété, et position qui choisit la page. */
  passage: Passage | null;
  beat: number;
  barBeats: number;
  width: number;
  height: number;
  font(size: number): string;
}

export const chartEnd = (timeline: Timeline) =>
  timeline.notes.reduce((end, note) => Math.max(end, note.startBeat + note.durationBeats), 0);

/** Barres de reprise d'une ligne de la page, entre les ordonnées `top` et `bottom`. */
export function paintRowBounds(
  paint: PagePaint,
  page: Page,
  row: Row,
  top: number,
  bottom: number,
  space: number,
): void {
  const { passage, ctx, theme } = paint;
  if (!passage) return;
  const middle = (top + bottom) / 2;
  const cross = { from: top, to: bottom, dots: [middle - space / 2, middle + space / 2] };
  const { fromBeat, toBeat } = passage;
  if (fromBeat >= row.fromBeat && fromBeat < row.toBeat) {
    repeatSign(ctx, page.xOfBar(row, fromBeat), 1, cross, theme.ink);
  }
  if (toBeat > row.fromBeat && toBeat <= row.toBeat) {
    repeatSign(ctx, page.xOfBar(row, toBeat), -1, cross, theme.ink);
  }
}

export function paintStaffPage(paint: PagePaint): void {
  const { ctx, theme, timeline, state, beat, barBeats, width, height } = paint;
  const clefs: Clef[] = (['treble', 'bass'] as const).filter((clef) =>
    timeline.notes.some((note) => clefOf(note) === clef),
  );
  if (clefs.length === 0) return;
  const space = Math.max(5, Math.min(12, height / (clefs.length === 2 ? 18 : 11)));
  const rowHeight = space * (clefs.length === 2 ? 17 : 11);
  const header = space * 6;
  const page = layoutPage({ beat, endBeat: chartEnd(timeline), barBeats, width, height, header, rowHeight });
  /** Ligne du bas d'une portée. */
  const baseY = (row: Row, clef: Clef) => row.top + space * (clefs.indexOf(clef) === 0 ? 7 : 14);

  ctx.fillStyle = theme.paper;
  ctx.fillRect(0, 0, width, height);

  for (const row of page.rows) {
    for (const clef of clefs) paintStaff(paint, page, row, clef, baseY(row, clef), space);
    // Barres de mesure communes aux deux portées.
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 1;
    const top = baseY(row, clefs[0]) - space * 4;
    const bottom = baseY(row, clefs[clefs.length - 1]);
    for (let at = row.fromBeat; at <= row.toBeat; at += barBeats) {
      const x = page.xOfBar(row, at);
      line(ctx, x, top, x, bottom);
    }
    line(ctx, PAGE_MARGIN, top, PAGE_MARGIN, bottom);
    paintRowBounds(paint, page, row, top, bottom, space);
  }

  // Jugements au-dessus de la portée.
  for (const row of page.rows) {
    const lastMark = new Map<Clef, number>();
    timeline.forEachIn(row.fromBeat, row.toBeat, (note) => {
      const result = state?.results.get(note.id);
      if (!result || note.startBeat < row.fromBeat) return;
      const color = result.judgement === 'miss' ? theme.inkDanger : theme.inkSuccess;
      const x = page.xOfNote(row, note.startBeat);
      if (x - (lastMark.get(clefOf(note)) ?? -Infinity) < space) return;
      lastMark.set(clefOf(note), x);
      judgementMark(ctx, result.judgement, x, baseY(row, clefOf(note)) - space * 6, space * 0.7, color);
    });
  }

  const current = page.rowAt(Math.max(0, beat));
  if (current && state) {
    const x = page.xOfNote(current, Math.max(0, beat));
    ctx.strokeStyle = theme.inkSuccess;
    ctx.lineWidth = 2;
    line(ctx, x, baseY(current, clefs[0]) - space * 5, x, baseY(current, clefs[clefs.length - 1]) + space);
  }
}

function paintStaff(paint: PagePaint, page: Page, row: Row, clef: Clef, base: number, space: number): void {
  const { ctx, theme, timeline, barBeats } = paint;
  const right = page.xOfBar(row, row.toBeat);
  ctx.strokeStyle = theme.inkMuted;
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i += 1) line(ctx, PAGE_MARGIN, base - i * space, right, base - i * space);
  paintClef(ctx, theme, clef, PAGE_MARGIN + space * 1.8, base, space);
  ctx.fillStyle = theme.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (row.fromBeat === 0) {
    ctx.font = paint.font(space * 2.2);
    ctx.fillText(String(barBeats), PAGE_MARGIN + space * 4.8, base - space * 3);
    ctx.fillText('4', PAGE_MARGIN + space * 4.8, base - space);
  }

  const notes: ChartNote[] = [];
  timeline.forEachIn(row.fromBeat, row.toBeat, (note) => {
    if (clefOf(note) === clef) notes.push(note);
  });

  for (let start = row.fromBeat; start < row.toBeat; start += barBeats) {
    const inside = notes.filter((note) => note.startBeat >= start && note.startBeat < start + barBeats);
    for (const rest of restsIn(start, barBeats, notes)) {
      const whole = rest.value === 4;
      const x = whole ? page.xOfBar(row, start) + page.measureWidth / 2 : page.xOfNote(row, rest.beat);
      ctx.globalAlpha = isOutside(paint.passage, rest.beat) ? DIMMED : 1;
      paintRest(ctx, theme, rest.value, x, base, space);
    }
    ctx.globalAlpha = 1;
    paintNotes(paint, page, row, clef, base, space, inside);
  }
}

/** Accord ou note seule à une position de la portée. */
interface Stack {
  x: number;
  startBeat: number;
  figure: Figure;
  notes: ChartNote[];
  low: number;
  high: number;
}

/** Les croches et doubles croches d'un même temps se relient ; les autres restent seules. */
function byBeam(stacks: Stack[]): Stack[][] {
  const clusters: Stack[][] = [];
  let beat = Number.NaN;
  for (const stack of stacks) {
    const own = stack.figure.value <= 0.5 ? Math.floor(stack.startBeat + 1e-6) : Number.NaN;
    if (own === beat) clusters[clusters.length - 1].push(stack);
    else clusters.push([stack]);
    beat = own;
  }
  return clusters;
}

function paintNotes(
  paint: PagePaint,
  page: Page,
  row: Row,
  clef: Clef,
  base: number,
  space: number,
  notes: ChartNote[],
): void {
  const { ctx, theme } = paint;
  const bottom = BOTTOM_STEP[clef];
  const yOf = (step: number) => base - ((step - bottom) * space) / 2;
  /** Dernière altération écrite par degré dans la mesure. */
  const altered = new Map<number, boolean>();
  const groups = new Map<number, ChartNote[]>();
  for (const note of notes) groups.set(note.startBeat, [...(groups.get(note.startBeat) ?? []), note]);

  const stacks: Stack[] = [];
  let lastX = -Infinity;
  for (const [startBeat, group] of groups) {
    const x = page.xOfNote(row, startBeat);
    // À moins de 3 px, les notes se recouvrent : inutile de les redessiner.
    if (x - lastX < 3) continue;
    lastX = x;
    const figure = figureFor(Math.min(...group.map((note) => note.durationBeats)));
    const steps = group.map((note) => staffStep(note.midi).step);
    stacks.push({ x, startBeat, figure, notes: group, low: Math.min(...steps), high: Math.max(...steps) });
  }

  const alphaOf = (stack: Stack) => (isOutside(paint.passage, stack.startBeat) ? DIMMED : 1);
  for (const stack of stacks) {
    const { x, figure } = stack;
    ctx.globalAlpha = alphaOf(stack);
    ctx.fillStyle = theme.ink;
    ctx.strokeStyle = theme.ink;
    for (const note of stack.notes) {
      const { step, sharp } = staffStep(note.midi);
      const y = yOf(step);
      ctx.lineWidth = 1;
      for (let ledger = bottom - 2; ledger >= step; ledger -= 2) {
        line(ctx, x - space, yOf(ledger), x + space, yOf(ledger));
      }
      for (let ledger = bottom + 10; ledger <= step; ledger += 2) {
        line(ctx, x - space, yOf(ledger), x + space, yOf(ledger));
      }
      if (sharp !== (altered.get(step) ?? false)) {
        ctx.font = paint.font(space * 1.8);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sharp ? '♯' : '♮', x - space * 1.4, y);
        altered.set(step, sharp);
      }
      ctx.beginPath();
      ctx.ellipse(x, y, space * 0.68, space * 0.5, -0.3, 0, Math.PI * 2);
      if (figure.value >= 2) {
        ctx.lineWidth = Math.max(1.5, space * 0.22);
        ctx.stroke();
      } else {
        ctx.fill();
      }
      if (figure.dotted) {
        disc(ctx, x + space * 1.2, y - (step % 2 === bottom % 2 ? space / 2 : 0), space * 0.18);
        ctx.fill();
      }
    }
  }

  const middle = bottom + 4;
  for (const cluster of byBeam(stacks)) {
    if (cluster[0].figure.value >= 4) continue;
    // Un seul sens de hampe par groupe relié.
    const up = (Math.min(...cluster.map((s) => s.low)) + Math.max(...cluster.map((s) => s.high))) / 2 < middle;
    const away = up ? 1 : -1;
    const stemX = (stack: Stack) => stack.x + away * space * 0.62;
    const tipOf = (stack: Stack) => (up ? yOf(stack.high) - space * 3.2 : yOf(stack.low) + space * 3.2);
    const first = cluster[0];
    const last = cluster[cluster.length - 1];

    // La barre suit la première et la dernière note, en pente douce, sans raccourcir de hampe.
    const rise = Math.max(-space, Math.min(space, tipOf(last) - tipOf(first)));
    const span = stemX(last) - stemX(first);
    const slope = span > 0 ? rise / span : 0;
    const along = (x: number) => tipOf(first) + (x - stemX(first)) * slope;
    const shifts = cluster.map((stack) => tipOf(stack) - along(stemX(stack)));
    const shift = up ? Math.min(...shifts) : Math.max(...shifts);
    const beamY = (x: number) => along(x) + shift;

    ctx.strokeStyle = theme.ink;
    ctx.fillStyle = theme.ink;
    for (const stack of cluster) {
      ctx.globalAlpha = alphaOf(stack);
      ctx.lineWidth = 1.5;
      line(ctx, stemX(stack), up ? yOf(stack.low) : yOf(stack.high), stemX(stack), beamY(stemX(stack)));
    }

    if (cluster.length === 1) {
      const flags = first.figure.value <= 0.25 ? 2 : first.figure.value <= 0.5 ? 1 : 0;
      const x = stemX(first);
      for (let i = 0; i < flags; i += 1) {
        const y = beamY(x) + away * i * space * 0.8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + space * 1.3, y + away * space * 0.9, x + space * 0.8, y + away * space * 2);
        ctx.stroke();
      }
      continue;
    }

    ctx.globalAlpha = Math.max(...cluster.map(alphaOf));
    /** Barre entre deux abscisses ; `level` 1 = la seconde, côté notes. */
    const beam = (from: number, to: number, level: number) => {
      const offset = away * level * space * 0.75;
      const thickness = away * space * 0.45;
      ctx.beginPath();
      ctx.moveTo(from, beamY(from) + offset);
      ctx.lineTo(to, beamY(to) + offset);
      ctx.lineTo(to, beamY(to) + offset + thickness);
      ctx.lineTo(from, beamY(from) + offset + thickness);
      ctx.closePath();
      ctx.fill();
    };
    beam(stemX(first), stemX(last), 0);
    const short = (stack: Stack | undefined) => stack !== undefined && stack.figure.value <= 0.25;
    cluster.forEach((stack, i) => {
      if (!short(stack)) return;
      const next = cluster[i + 1];
      const previous = cluster[i - 1];
      if (short(next)) beam(stemX(stack), stemX(next), 1);
      else if (!short(previous)) {
        // Double croche isolée : un bout de seconde barre tourné vers sa voisine.
        const neighbor = previous ?? next;
        const length = Math.min(space * 1.2, Math.abs(stemX(neighbor) - stemX(stack)) / 2);
        const end = stemX(stack) + (previous ? -length : length);
        beam(Math.min(stemX(stack), end), Math.max(stemX(stack), end), 1);
      }
    });
  }
  ctx.globalAlpha = 1;
}

function paintClef(ctx: Ctx, theme: Theme, clef: Clef, x: number, base: number, s: number): void {
  ctx.strokeStyle = theme.ink;
  ctx.fillStyle = theme.ink;
  ctx.lineWidth = Math.max(1.5, s * 0.22);
  // Origine sur la ligne qui donne son nom à la clé : sol (2e ligne) ou fa (4e ligne).
  const y = base - s * (clef === 'treble' ? 1 : 3);
  const curve = (a: number, b: number, c: number, d: number, e: number, f: number) =>
    ctx.bezierCurveTo(x + a * s, y + b * s, x + c * s, y + d * s, x + e * s, y + f * s);
  const dot = (dx: number, dy: number, r: number) => {
    disc(ctx, x + dx * s, y + dy * s, r * s);
    ctx.fill();
  };
  ctx.beginPath();
  if (clef === 'treble') {
    ctx.moveTo(x, y + 0.2 * s);
    curve(-0.1, -0.7, 1.1, -0.8, 1.2, 0.1);
    curve(1.3, 1.1, 0, 1.4, -0.6, 0.6);
    curve(-1.3, -0.4, -0.6, -1.5, 0.4, -2.4);
    curve(1.2, -3.1, 1.2, -4.5, 0.6, -4.5);
    curve(0.1, -4.5, -0.2, -3.4, 0, -2.4);
    ctx.lineTo(x + 0.6 * s, y + 2 * s);
    curve(0.8, 3, -0.4, 3.1, -0.4, 2.4);
    ctx.stroke();
    dot(-0.15, 2.4, 0.32);
  } else {
    ctx.moveTo(x - 0.8 * s, y);
    curve(-0.8, -1.3, 1.1, -1.3, 1.1, 0.2);
    curve(1.1, 1.5, 0, 2.3, -1, 2.8);
    ctx.stroke();
    dot(-0.6, 0, 0.35);
    dot(1.8, -0.5, 0.18);
    dot(1.8, 0.5, 0.18);
  }
}

function paintRest(ctx: Ctx, theme: Theme, value: number, x: number, base: number, s: number): void {
  ctx.fillStyle = theme.ink;
  ctx.strokeStyle = theme.ink;
  if (value === 4) {
    ctx.fillRect(x - s * 0.6, base - s * 3, s * 1.2, s * 0.5);
  } else if (value === 2) {
    ctx.fillRect(x - s * 0.6, base - s * 2.5, s * 1.2, s * 0.5);
  } else if (value === 1) {
    ctx.lineWidth = Math.max(1.5, s * 0.3);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.3, base - s * 3.4);
    ctx.lineTo(x + s * 0.4, base - s * 2.5);
    ctx.lineTo(x - s * 0.2, base - s * 1.8);
    ctx.lineTo(x + s * 0.4, base - s * 1.1);
    ctx.quadraticCurveTo(x - s * 0.7, base - s * 1.3, x, base - s * 0.5);
    ctx.stroke();
  } else {
    ctx.lineWidth = 1.5;
    const hooks = value === 0.5 ? 1 : 2;
    line(ctx, x + s * 0.5, base - s * 3, x - s * 0.3, base - s * (hooks === 1 ? 1 : 0.2));
    for (let i = 0; i < hooks; i += 1) {
      const y = base - s * (2.8 - i);
      const hx = x + s * (0.5 - 0.35 * i);
      line(ctx, hx, y - s * 0.2, hx - s * 0.8, y + s * 0.1);
      disc(ctx, hx - s * 0.8, y, s * 0.24);
      ctx.fill();
    }
  }
}
