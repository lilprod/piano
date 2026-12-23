import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { services } from '../../app/services';
import type {
  AidLevel,
  Chart,
  EngineState,
  GameEngine,
  InputDevice,
  InputSource,
  PlayerEvent,
  RunResult,
  StageRenderer,
} from '../../contracts';
import { fr } from '../../i18n/fr';
import { Button, Icon, Notice } from '../../ui';
import { availableSources } from '../common/sources';
import { InputErrorPanel } from '../InputErrorPanel';
import { isVirtual } from '../inputs';
import { useApp } from '../store';
import { accuracySoFar, passageNotes } from './accuracy';
import { ChordPad } from './ChordPad';
import { chartChords, mixesChordsAndMelody } from './chords';
import { StageCanvas } from './StageCanvas';
import { useNotes } from './useNotes';

type Status = EngineState['status'];

const STATUS_TEXT: Record<Status, string> = {
  idle: fr.stage.ready,
  countdown: fr.stage.countdown,
  running: fr.stage.running,
  waiting: fr.stage.waiting,
  paused: fr.stage.paused,
  finished: fr.stage.finished,
};

const now = () => services.audio.context.currentTime;

/** Une partie sur un morceau, du bouton « Commencer » au résultat. Le jugement reste au moteur. */
export function PlayStage({
  chart,
  mode,
  speed,
  aid,
  onFinish,
  onSkip,
  loop,
  onPlayingChange,
}: {
  chart: Chart;
  mode: 'wait' | 'flow';
  speed: number;
  aid: AidLevel;
  onFinish(result: RunResult): void;
  onSkip?: () => void;
  /** Passage répété : la partie ne finit pas seule, l'élève l'arrête. */
  loop?: { fromBeat: number; toBeat: number };
  /** Signale le début et la fin du jeu ; active aussi le bouton « Arrêter ». */
  onPlayingChange?(playing: boolean): void;
}) {
  const preferred = useApp((s) => s.settings?.preferredSource);
  const devices = useApp((s) => s.devices);
  const source: InputSource = preferred ?? 'touch';
  const [status, setStatus] = useState<Status>('idle');
  const [starting, setStarting] = useState(false);
  const [clickChoice, setClick] = useState<boolean | null>(null);
  // Au micro, le clic perturberait la détection : coupé tant que l'élève ne le demande pas.
  const click = clickChoice ?? source !== 'mic';
  const [found, setFound] = useState<InputDevice[]>([]);

  const engine = useRef<GameEngine | null>(null);
  const lastStatus = useRef<Status>('idle');
  const lastBeat = useRef<number | null>(null);
  const frame = useRef<((renderer: StageRenderer) => void) | null>(null);
  const combo = useRef<HTMLElement>(null);
  const accuracy = useRef<HTMLElement>(null);
  const beats = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);

  const pause = useCallback(() => {
    const current = lastStatus.current;
    if (current !== 'running' && current !== 'waiting' && current !== 'countdown') return;
    engine.current?.pause(now());
  }, []);
  /** Vrai instrument absent : la partie reste en pause. */
  const missing = useRef(false);
  const resume = useCallback(() => {
    if (!missing.current) engine.current?.resume(now());
  }, []);

  const handle = useCallback((event: PlayerEvent) => engine.current?.handle(event), []);
  const { pressed, start, error, clearError, reconnected } = useNotes(source, chart.instrument, handle, pause);
  const blocked = error !== null && !isVirtual(source);
  useEffect(() => {
    missing.current = blocked;
  }, [blocked]);

  useEffect(() => {
    frame.current = (renderer) => {
      const state = engine.current?.tick(now()) ?? null;
      renderer.draw(state, aid, pressed.current);
      if (!state) return;
      const set = (element: HTMLElement | null, text: string) => {
        if (element && element.textContent !== text) element.textContent = text;
      };
      set(combo.current, String(state.combo));
      // La boucle est celle de la partie en cours : ses réglages sont masqués pendant le jeu.
      const soFar = accuracySoFar(state, passageNotes(chart, loop));
      set(accuracy.current, soFar === null ? '–' : `${Math.round(soFar * 100)} %`);

      const beat = Math.floor(state.beat);
      const sounding = state.status === 'running' || state.status === 'countdown';
      if (mode === 'flow' && sounding && beat !== lastBeat.current) {
        lastBeat.current = beat;
        const inBar = ((beat % chart.beatsPerBar) + chart.beatsPerBar) % chart.beatsPerBar;
        // Repère visuel : le temps en cours grossit, avec ou sans son.
        Array.from(beats.current?.children ?? []).forEach((dot, i) => dot.classList.toggle('beat-on', i === inBar));
        if (click) services.audio.click(inBar === 0);
      }

      if (state.status !== lastStatus.current) {
        lastStatus.current = state.status;
        setStatus(state.status);
        if (state.status === 'finished') {
          const result = engine.current?.result();
          if (result) onFinish(result);
        }
      }
    };
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (lastStatus.current === 'paused') resume();
      else pause();
    };
    const onHidden = () => {
      if (document.hidden) pause();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [pause, resume]);

  useEffect(() => {
    let cancelled = false;
    if (!isVirtual(source)) {
      services.inputs[source]
        .listDevices()
        .then((list) => !cancelled && setFound(list))
        .catch(() => !cancelled && setFound([]));
    }
    return () => {
      cancelled = true;
    };
  }, [source]);

  // Le clavier suit le bouton principal : Commencer, puis Pause ou Reprendre.
  const playing = status !== 'idle' && status !== 'finished';
  const paused = status === 'paused';
  const report = useRef(onPlayingChange);
  useEffect(() => {
    report.current = onPlayingChange;
  });
  useEffect(() => report.current?.(playing), [playing]);
  useEffect(() => {
    primary.current?.focus({ preventScroll: true });
  }, [playing, paused]);

  const launch = async () => {
    setStarting(true);
    try {
      await services.audio.unlock();
      if (!(await start(devices[source]))) return;
      const next = services.createEngine();
      next.start(chart, { mode, speed, aid, source, loop }, now());
      engine.current = next;
      lastBeat.current = null;
      lastStatus.current = 'idle';
    } finally {
      setStarting(false);
    }
  };

  const stop = () => {
    engine.current = null;
    lastStatus.current = 'idle';
    setStatus('idle');
  };

  const choose = (next: InputSource) => {
    clearError();
    // Changer d'entrée annule la partie : elle ne peut pas mélanger écran et vrai instrument.
    stop();
    void useApp.getState().updateSettings({ preferredSource: next });
  };

  const options = availableSources();
  const view = useMemo(() => ({ loop: loop ?? null }), [loop]);
  // À l'écran, six cordes d'un coup sont impossibles au doigt : un bouton par accord.
  const chords = useMemo(() => (chart.instrument === 'guitar' ? chartChords(chart) : []), [chart]);

  return (
    <div className="stage" data-status={status}>
      {error && (
        <InputErrorPanel
          error={error}
          source={source}
          onRetry={launch}
          onChoose={choose}
          lostNote={playing ? fr.lostNote.paused : undefined}
        />
      )}

      {reconnected && paused && <Notice tone="success">{fr.reconnected}</Notice>}

      <div className="stage-bar">
        {!playing ? (
          <>
            <label className="field">
              <span>{fr.stage.input}</span>
              <select value={isVirtual(source) ? 'touch' : source} onChange={(e) => choose(e.target.value as InputSource)}>
                {options.map((name) => (
                  <option key={name} value={name}>
                    {fr.source[name]}
                  </option>
                ))}
              </select>
            </label>
            {!isVirtual(source) && found.length > 1 && (
              <label className="field">
                <span>{fr.onboarding.device}</span>
                <select
                  value={devices[source] ?? found[0]?.id}
                  onChange={(e) => useApp.getState().setDevice(source, e.target.value)}
                >
                  {found.map((device) => (
                    <option key={device.id} value={device.id}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        ) : (
          <>
            {!paused && (
              <Button key="pause" ref={primary} onClick={pause}>
                <Icon name="pause" /> {fr.stage.pause}
              </Button>
            )}
            <Button onClick={launch}>
              <Icon name="restart" /> {fr.stage.restart}
            </Button>
            {onPlayingChange && (
              <Button onClick={stop}>
                <Icon name="close" /> {fr.stage.stop}
              </Button>
            )}
          </>
        )}
        {mode === 'flow' && (
          <>
            <div className="beats" ref={beats} role="img" aria-label={fr.stage.beat}>
              {Array.from({ length: chart.beatsPerBar }, (_, i) => (
                <span key={i} className={i === 0 ? 'beat beat-first' : 'beat'} />
              ))}
            </div>
            <label className="check">
              <input type="checkbox" checked={click} onChange={(e) => setClick(e.target.checked)} />
              {fr.stage.click}
            </label>
          </>
        )}
        {speed < 1 && <span className="chip">{fr.stage.speed(Math.round(speed * 100))}</span>}
        {playing && (
          <dl className="hud">
            <div>
              <dt>{fr.stage.combo}</dt>
              <dd ref={combo}>0</dd>
            </div>
            <div>
              <dt>{fr.stage.accuracy}</dt>
              <dd ref={accuracy}>–</dd>
            </div>
          </dl>
        )}
      </div>

      <div className="stage-set">
        <StageCanvas instrument={chart.instrument} chart={chart} label={fr.stage.stageLabel(chart.title)} frame={frame} view={view} />
        {/* L'action du moment se trouve là où l'élève regarde déjà. */}
        {(!playing || paused) && (
          <div className="stage-cue">
            {paused ? (
              <>
                {/* aria-disabled : le bouton garde le focus et fait lire la raison. */}
                <Button
                  key="resume"
                  ref={primary}
                  variant="primary"
                  className="btn-big"
                  onClick={resume}
                  aria-disabled={blocked}
                  aria-describedby={blocked ? 'resume-blocked' : undefined}
                >
                  <Icon name="play" /> {fr.stage.resume}
                </Button>
                {blocked && (
                  <p id="resume-blocked" className="resume-blocked">
                    {fr.resumeBlocked[source === 'mic' ? 'mic' : 'midi']}
                  </p>
                )}
              </>
            ) : (
              <Button key="start" ref={primary} variant="primary" className="btn-big" onClick={launch} disabled={starting}>
                <Icon name="play" /> {starting ? fr.onboarding.connecting : fr.stage.start}
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="stage-foot">
        <div>
          <p className="stage-status" role="status">
            <strong>{STATUS_TEXT[status]}</strong>{' '}
            <span className="stage-hint">{!isVirtual(source)
                ? fr.stage.realHint
                : chart.instrument === 'guitar'
                  ? fr.stage.keyboardHintGuitar
                  : fr.stage.keyboardHint}</span>
          </p>
          {source === 'mic' && (
            <p className="stage-status">
              {fr.onboarding.headphones} {mode === 'flow' && fr.stage.micClick}
            </p>
          )}
          {source === 'mic' && mixesChordsAndMelody(chart) && <p className="stage-status">{fr.stage.micMix}</p>}
          <p className="stage-status stage-hint rotate-hint">{fr.stage.rotate}</p>
        </div>
        {isVirtual(source) && chords.length > 0 && <ChordPad chords={chords} />}
        {onSkip && (
          <Button variant="quiet" onClick={onSkip}>
            {fr.stage.skipStep}
          </Button>
        )}
      </div>
    </div>
  );
}
