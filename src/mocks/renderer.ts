import type { Instrument, StageRenderer } from '../contracts';

/** Écrit seulement ce qui devrait être dessiné. */
export function createMockRenderer(instrument: Instrument): StageRenderer {
  let canvas: HTMLCanvasElement | undefined;
  let title = '';
  return {
    mount: (target, chart) => {
      canvas = target;
      title = chart?.title ?? 'Jeu libre';
    },
    draw: (state, aid, pressed) => {
      const context = canvas?.getContext('2d');
      if (!canvas || !context) return;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = '16px sans-serif';
      context.fillText(`Scène factice (${instrument}) : ${title}`, 12, 24);
      context.fillText(`aide ${aid}, temps ${state?.beat.toFixed(1) ?? '-'}, touches ${[...pressed].join(' ')}`, 12, 48);
    },
    resize: (width, height, pixelRatio) => {
      if (!canvas) return;
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;
      canvas.getContext('2d')?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    },
    setView: () => {},
    hitTest: () => (instrument === 'piano' ? 60 : 64),
    destroy: () => {
      canvas = undefined;
    },
  };
}
