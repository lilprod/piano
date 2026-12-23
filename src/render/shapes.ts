/** Formes dessinées : l'information ne passe jamais par la couleur seule. */
import type { Judgement } from '../contracts';
import type { Theme } from './theme';

export type Ctx = CanvasRenderingContext2D;

export function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number): void {
  ctx.beginPath();
  traceRounded(ctx, x, y, w, h, radius);
}

/** Ajoute un rectangle arrondi au tracé courant. */
export function traceRounded(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Ajoute une barre de note au tracé courant : bouts ronds pour la main droite, en losange pour la
 * gauche. Plusieurs barres se remplissent ainsi en une fois.
 */
export function traceHand(ctx: Ctx, hand: 'left' | 'right', x: number, y: number, w: number, h: number): void {
  if (hand === 'right') {
    traceRounded(ctx, x, y, w, h, w / 2);
    return;
  }
  const tip = Math.min(w / 2, h / 2);
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w, y + tip);
  ctx.lineTo(x + w, y + h - tip);
  ctx.lineTo(x + w / 2, y + h);
  ctx.lineTo(x, y + h - tip);
  ctx.lineTo(x, y + tip);
  ctx.closePath();
}

export function disc(ctx: Ctx, x: number, y: number, radius: number): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
}

export function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function judgementColor(theme: Theme, judgement: Judgement): string {
  return {
    perfect: theme.judgePerfect,
    good: theme.judgeGood,
    ok: theme.judgeOk,
    miss: theme.judgeMiss,
  }[judgement];
}

/** parfait : étoile ; bien : double coche ; juste : coche ; manqué : croix. */
export function judgementMark(ctx: Ctx, judgement: Judgement, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r / 3);
  ctx.beginPath();
  if (judgement === 'perfect') {
    for (let i = 0; i < 10; i += 1) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const length = i % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(angle) * length;
      const py = y + Math.sin(angle) * length;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (judgement === 'miss') {
    ctx.moveTo(x - r * 0.7, y - r * 0.7);
    ctx.lineTo(x + r * 0.7, y + r * 0.7);
    ctx.moveTo(x + r * 0.7, y - r * 0.7);
    ctx.lineTo(x - r * 0.7, y + r * 0.7);
  } else {
    const ticks = judgement === 'good' ? [-r * 0.3, r * 0.3] : [0];
    for (const shift of ticks) {
      ctx.moveTo(x - r * 0.7 + shift, y);
      ctx.lineTo(x - r * 0.2 + shift, y + r * 0.55);
      ctx.lineTo(x + r * 0.7 + shift, y - r * 0.55);
    }
  }
  ctx.stroke();
}

/**
 * Barre de reprise d'une partition : trait épais, trait fin, deux points tournés vers le passage.
 * `inward` est le sens du passage sur l'axe du temps. La barre est verticale quand le temps va de
 * gauche à droite, horizontale quand il monte (`rising`).
 */
export function repeatSign(
  ctx: Ctx,
  at: number,
  inward: 1 | -1,
  cross: { from: number; to: number; dots: readonly number[]; rising?: boolean },
  color: string,
): void {
  const { from, to, dots, rising } = cross;
  const bar = (position: number, width: number) => {
    ctx.lineWidth = width;
    if (rising) line(ctx, from, position, to, position);
    else line(ctx, position, from, position, to);
  };
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  bar(at, 4);
  bar(at + inward * 5, 1.5);
  for (const dot of dots) {
    const position = at + inward * 10;
    disc(ctx, rising ? dot : position, rising ? position : dot, 2.5);
    ctx.fill();
  }
}
