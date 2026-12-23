/** Partie commune aux rendus : canvas, taille, thème, dessin. */
import type { AidLevel, Chart, EngineState, RendererOptions, StageRenderer, StageView } from '../contracts';
import type { Passage } from './passage';
import type { Ctx } from './shapes';
import { readTheme, type Theme } from './theme';
import { Timeline } from './timeline';

export abstract class CanvasRenderer implements StageRenderer {
  protected chart: Chart | null = null;
  protected timeline = new Timeline(null);
  protected theme: Theme = readTheme();
  protected width = 0;
  protected height = 0;
  protected readonly leftHanded: boolean;
  protected readonly noteNames: 'solfege' | 'letters';
  protected readonly reducedMotion: boolean;
  /** Réglages de `setView` : ils survivent à un `mount`. */
  protected lowMidi: number | null = null;
  protected loop: Passage | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: Ctx | null = null;
  private ratio = 1;
  private sized = false;

  constructor(options: RendererOptions = {}) {
    this.leftHanded = options.leftHanded ?? false;
    this.noteNames = options.noteNames ?? 'solfege';
    this.reducedMotion =
      options.reducedMotion ??
      (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  mount(canvas: HTMLCanvasElement, chart: Chart | null): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.chart = chart;
    this.timeline = new Timeline(chart);
    this.theme = readTheme(canvas);
    // Sans resize préalable, on part de la taille du canvas.
    if (!this.sized) {
      this.width = canvas.width;
      this.height = canvas.height;
    }
    this.apply();
  }

  /** Dimensions en pixels CSS ; la taille affichée du canvas reste fixée par l'appelant. */
  resize(width: number, height: number, pixelRatio: number): void {
    this.width = width;
    this.height = height;
    this.ratio = pixelRatio > 0 ? pixelRatio : 1;
    this.sized = true;
    this.apply();
  }

  private apply(): void {
    if (!this.canvas) return;
    if (this.sized) {
      this.canvas.width = Math.round(this.width * this.ratio);
      this.canvas.height = Math.round(this.height * this.ratio);
      this.ctx?.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    }
    if (this.ready()) this.layout();
  }

  private ready(): boolean {
    return this.canvas !== null && this.width > 0 && this.height > 0;
  }

  draw(state: EngineState | null, aid: AidLevel, pressed: ReadonlySet<number>): void {
    const ctx = this.ctx;
    if (!ctx || !this.ready()) return;
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.theme.stageBg;
    ctx.fillRect(0, 0, this.width, this.height);
    this.paint(ctx, state, aid, pressed);
    ctx.globalAlpha = 1;
  }

  setView(view: StageView): void {
    if (view.loop !== undefined) {
      this.loop = view.loop && view.loop.toBeat > view.loop.fromBeat ? { ...view.loop } : null;
    }
    // Seule la note la plus grave change la géométrie, donc le toucher.
    if (view.lowMidi !== undefined && view.lowMidi !== this.lowMidi) {
      this.lowMidi = view.lowMidi;
      if (this.ready()) this.layout();
    }
  }

  /** Position montrée ; avant de commencer, le début du passage répété. */
  protected viewBeat(state: EngineState | null): number {
    return state && state.status !== 'idle' ? state.beat : (this.loop?.fromBeat ?? 0);
  }

  protected playing(state: EngineState | null): boolean {
    return state !== null && state.status !== 'idle' && state.status !== 'finished';
  }

  /** Coordonnées en pixels CSS depuis le coin haut gauche du canvas. */
  hitTest(x: number, y: number): number | null {
    if (!this.ready() || x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    return this.locate(x, y);
  }

  destroy(): void {
    this.canvas = null;
    this.ctx = null;
    this.chart = null;
    this.timeline = new Timeline(null);
  }

  protected font(size: number, bold = true): string {
    return `${bold ? '700 ' : ''}${Math.round(size)}px ${this.theme.font}`;
  }

  /** Grand chiffre du décompte, déduit de la position (le décompte dure une mesure). */
  protected countdown(ctx: Ctx, state: EngineState | null, x: number, y: number, size: number, color: string): void {
    if (state?.status !== 'countdown' || !this.chart) return;
    const bar = this.chart.beatsPerBar;
    // Une boucle décompte jusqu'à son début, qui ne tombe pas forcément sur une mesure.
    const start = this.loop && state.beat < this.loop.fromBeat ? this.loop.fromBeat : 0;
    const remaining = state.beat < start ? start - state.beat : bar - (state.beat % bar);
    ctx.fillStyle = color;
    ctx.font = this.font(size);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(remaining - 1e-6)), x, y);
  }

  protected abstract layout(): void;
  protected abstract paint(ctx: Ctx, state: EngineState | null, aid: AidLevel, pressed: ReadonlySet<number>): void;
  protected abstract locate(x: number, y: number): number | null;
}
