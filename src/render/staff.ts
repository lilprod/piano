/** Partition fixe pour le piano : clé de sol, clé de fa, ou les deux. */
import type { ChartNote, EngineState } from '../contracts';
import { BOTTOM_STEP, figureFor, restsIn, staffStep } from './notation';
import { PAGE_MARGIN, layoutPage, type Page, type Row } from './page';
import { disc, judgementMark, line, type Ctx } from './shapes';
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
  barBeats: number;
  width: number;
  height: number;
  font(size: number): string;
}

export const chartEnd = (timeline: Timeline) =>
  timeline.notes.reduce((end, note) => Math.max(end, note.startBeat + note.durationBeats), 0);

export function paintStaffPage(paint: PagePaint): void {
  const { ctx, theme, timeline, state, barBeats, width, height } = paint;
  const clefs: Clef[] = (['treble', 'bass'] as const).filter((clef) =>
    timeline.notes.some((note) => clefOf(note) === clef),
  );
  if (clefs.length === 0) return;
  const space = Math.max(5, Math.min(12, height / (clefs.length === 2 ? 18 : 11)));
  const rowHeight = space * (clefs.length === 2 ? 17 : 11);
  const header = space * 6;
  const beat = state?.beat ?? 0;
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
      paintRest(ctx, theme, rest.value, x, base, space);
    }
    paintNotes(paint, page, row, clef, base, space, inside);
  }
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

  let lastX = -Infinity;
  for (const [startBeat, group] of groups) {
    const x = page.xOfNote(row, startBeat);
    // À moins de 3 px, les notes se recouvrent : inutile de les redessiner.
    if (x - lastX < 3) continue;
    lastX = x;
    const figure = figureFor(Math.min(...group.map((note) => note.durationBeats)));
    const steps = group.map((note) => staffStep(note.midi).step);
    const low = Math.min(...steps);
    const high = Math.max(...steps);
    const up = (low + high) / 2 < bottom + 4;

    ctx.fillStyle = theme.ink;
    ctx.strokeStyle = theme.ink;
    for (const note of group) {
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

    if (figure.value >= 4) continue;
    const stemX = x + (up ? space * 0.62 : -space * 0.62);
    const tip = up ? yOf(high) - space * 3.2 : yOf(low) + space * 3.2;
    ctx.lineWidth = 1.5;
    line(ctx, stemX, up ? yOf(low) : yOf(high), stemX, tip);
    const flags = figure.value <= 0.25 ? 2 : figure.value <= 0.5 ? 1 : 0;
    const away = up ? 1 : -1;
    for (let i = 0; i < flags; i += 1) {
      const y = tip + away * i * space * 0.8;
      ctx.beginPath();
      ctx.moveTo(stemX, y);
      ctx.quadraticCurveTo(stemX + space * 1.3, y + away * space * 0.9, stemX + space * 0.8, y + away * space * 2);
      ctx.stroke();
    }
  }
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
