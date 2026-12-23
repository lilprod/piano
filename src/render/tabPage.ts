/** Tablature fixe pour la guitare. */
import { positionOf } from './fretboard';
import { PAGE_MARGIN, layoutPage } from './page';
import { chordLabel } from './names';
import { DIMMED, isOutside } from './passage';
import { chartEnd, paintRowBounds, type PagePaint } from './staff';
import { judgementMark, line } from './shapes';

export function paintTabPage(paint: PagePaint, noteNames: 'solfege' | 'letters'): void {
  const { ctx, theme, timeline, state, passage, beat, barBeats, width, height } = paint;
  const spacing = Math.max(9, Math.min(22, height / 9));
  const header = 24;
  const page = layoutPage({
    beat,
    endBeat: chartEnd(timeline),
    barBeats,
    width,
    height,
    header,
    rowHeight: spacing * 8.5,
  });
  const size = Math.max(11, Math.min(16, spacing * 0.95));

  ctx.fillStyle = theme.paper;
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const row of page.rows) {
    const lineY = (string: number) => row.top + spacing * 2 + (string - 1) * spacing;
    const right = page.xOfBar(row, row.toBeat);
    ctx.strokeStyle = theme.inkMuted;
    ctx.lineWidth = 1;
    for (let string = 1; string <= 6; string += 1) line(ctx, PAGE_MARGIN, lineY(string), right, lineY(string));
    for (let at = row.fromBeat; at <= row.toBeat; at += barBeats) {
      line(ctx, page.xOfBar(row, at), lineY(1), page.xOfBar(row, at), lineY(6));
    }
    ctx.fillStyle = theme.ink;
    ctx.font = paint.font(spacing * 1.1);
    ['T', 'A', 'B'].forEach((letter, i) => ctx.fillText(letter, PAGE_MARGIN + 10, lineY(2 + i * 1.5)));

    let chordBeat = Number.NaN;
    let chordX = -Infinity;
    /** Dernier chiffre par corde : des notes superposées ne sont pas réécrites. */
    const lastX = new Map<number, number>();
    timeline.forEachIn(row.fromBeat, row.toBeat, (note) => {
      const position = positionOf(note);
      if (!position || note.startBeat < row.fromBeat) return;
      const x = page.xOfNote(row, note.startBeat);
      const y = lineY(position.string);
      const alpha = isOutside(passage, note.startBeat) ? DIMMED : 1;
      if (note.chord && note.startBeat !== chordBeat && x - chordX >= 24) {
        chordBeat = note.startBeat;
        chordX = x;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = theme.ink;
        ctx.font = paint.font(size);
        ctx.fillText(chordLabel(note.chord, noteNames), x, lineY(1) - spacing);
        ctx.globalAlpha = 1;
      }
      if (x - (lastX.get(position.string) ?? -Infinity) < size * 0.5) return;
      lastX.set(position.string, x);
      // Le chiffre interrompt la ligne, comme sur une tablature imprimée.
      ctx.fillStyle = theme.paper;
      ctx.fillRect(x - size * 0.5, y - size * 0.55, size, size * 1.1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = theme.ink;
      ctx.font = paint.font(size);
      ctx.fillText(String(position.fret), x, y);
      ctx.globalAlpha = 1;
      const result = state?.results.get(note.id);
      if (result) {
        const color = result.judgement === 'miss' ? theme.inkDanger : theme.inkSuccess;
        judgementMark(ctx, result.judgement, x, lineY(6) + spacing, spacing * 0.4, color);
      }
    });
    // Après les chiffres, qui effaceraient les points ; ceux-ci tombent entre deux lignes.
    paintRowBounds(paint, page, row, lineY(1), lineY(6), spacing * 2);
  }

  const current = page.rowAt(Math.max(0, beat));
  if (current && state) {
    const x = page.xOfNote(current, Math.max(0, beat));
    ctx.strokeStyle = theme.inkSuccess;
    ctx.lineWidth = 2;
    line(ctx, x, current.top + spacing * 1.5, x, current.top + spacing * 7.5);
  }
}
