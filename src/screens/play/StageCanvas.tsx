import { useEffect, useRef, useSyncExternalStore, type PointerEvent, type RefObject } from 'react';
import { services } from '../../app/services';
import type { Chart, Instrument, StageRenderer, StageView } from '../../contracts';
import { useApp } from '../store';

const REDUCED = '(prefers-reduced-motion: reduce)';

function watchMotion(onChange: () => void) {
  const query = window.matchMedia?.(REDUCED);
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

/**
 * Canvas de la scène : montage du rendu, redimensionnement, jeu au doigt et boucle d'affichage.
 * `frame` est appelé à chaque image et ne doit provoquer aucun rendu React.
 */
export function StageCanvas({
  instrument,
  chart,
  label,
  frame,
  view,
}: {
  instrument: Instrument;
  chart: Chart | null;
  label: string;
  frame: RefObject<((renderer: StageRenderer) => void) | null>;
  /** Octave montrée, passage répété. À mémoriser par l'appelant. */
  view?: StageView;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<StageRenderer | null>(null);
  /** Note tenue par chaque doigt : un seul relâchement par appui. */
  const fingers = useRef(new Map<number, number>());
  const leftHanded = useApp((s) => s.settings?.leftHanded);
  const noteNames = useApp((s) => s.settings?.noteNames);
  // Le réglage de l'app OU celui du système.
  const setting = useApp((s) => s.settings?.reducedMotion);
  const system = useSyncExternalStore(watchMotion, () => window.matchMedia?.(REDUCED).matches ?? false);
  const reducedMotion = setting || system;

  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
    if (view) renderer.current?.setView(view);
  }, [view]);

  useEffect(() => {
    const element = canvas.current!;
    const container = box.current!;
    const held = fingers.current;
    const stage = services.createRenderer(instrument, { leftHanded, noteNames, reducedMotion });
    stage.mount(element, chart);
    if (viewRef.current) stage.setView(viewRef.current);
    renderer.current = stage;
    const resize = () => stage.resize(container.clientWidth, container.clientHeight, window.devicePixelRatio || 1);
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    let id = requestAnimationFrame(function loop() {
      frame.current?.(stage);
      id = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(id);
      observer.disconnect();
      held.forEach((midi) => services.inputs.touch.release(midi));
      held.clear();
      stage.destroy();
      renderer.current = null;
    };
  }, [instrument, chart, leftHanded, noteNames, reducedMotion, frame]);

  const release = (event: PointerEvent<HTMLCanvasElement>) => {
    const midi = fingers.current.get(event.pointerId);
    if (midi === undefined) return;
    fingers.current.delete(event.pointerId);
    services.inputs.touch.release(midi);
  };

  const press = (event: PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const midi = renderer.current?.hitTest(event.clientX - bounds.left, event.clientY - bounds.top);
    if (midi === null || midi === undefined) return;
    release(event);
    void services.audio.unlock();
    fingers.current.set(event.pointerId, midi);
    services.inputs.touch.press(midi);
  };

  return (
    <div className={`stage-box stage-box-${instrument}`} ref={box}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        onPointerDown={press}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={release}
        onLostPointerCapture={release}
        onContextMenu={(event) => event.preventDefault()}
      />
    </div>
  );
}
