import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { services } from '../app/services';
import type { InputSource, PlayerEvent, Profile, Recording, Settings, StageRenderer } from '../contracts';
import { fr } from '../i18n/fr';
import { Button, Icon, Notice } from '../ui';
import { availableSources } from './common/sources';
import { ProfileGate } from './common/ProfileGate';
import { InputErrorPanel } from './InputErrorPanel';
import { isVirtual } from './inputs';
import { StageCanvas } from './play/StageCanvas';
import { useNotes } from './play/useNotes';
import { useApp } from './store';
import './screens.css';
import './freeplay.css';

const LOWEST = 36;
const HIGHEST = 72;

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const label = (take: Recording) =>
  fr.freePlay.take(dateFormat.format(new Date(take.createdAt)), Math.max(1, Math.round(take.durationSeconds)));

function Takes({ takes, onChange }: { takes: Recording[]; onChange(): void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  /** Rang de la prise qui prendra le focus quand la liste aura changé. */
  const focusNext = useRef<number | null>(null);

  useEffect(() => () => services.recorder.stopPlayback(), []);

  // Après une suppression : la prise suivante, sinon la précédente, sinon le titre.
  useEffect(() => {
    if (focusNext.current === null) return;
    const rows = list.current?.children;
    const row = rows?.[Math.min(focusNext.current, rows.length - 1)];
    focusNext.current = null;
    const target = row?.querySelector('button') ?? document.getElementById('takes-title');
    target?.focus();
  }, [takes]);

  const toggle = async (take: Recording) => {
    services.recorder.stopPlayback();
    if (playing === take.id) return setPlaying(null);
    await services.audio.unlock();
    setPlaying(take.id);
    services.recorder.play(take, () => setPlaying(null));
  };

  const remove = async (id: string) => {
    setError(false);
    if (playing === id) services.recorder.stopPlayback();
    setAsking(null);
    try {
      focusNext.current = takes.findIndex((take) => take.id === id);
      await services.progress.deleteRecording(id);
      onChange();
    } catch {
      setError(true);
    }
  };

  return (
    <>
      {error && <Notice tone="danger">{fr.freePlay.deleteError}</Notice>}
      {takes.length === 0 ? (
        <p className="takes-empty">{fr.freePlay.empty}</p>
      ) : (
        <ul className="takes" ref={list}>
          {takes.map((take) => (
            <li key={take.id}>
              <span className="take-name">
                <Icon name={take.instrument} /> {label(take)}
              </span>
              {asking === take.id ? (
                <span className="take-actions">
                  <strong>{fr.freePlay.confirmDelete}</strong>
                  <Button autoFocus onClick={() => setAsking(null)}>
                    {fr.freePlay.no}
                  </Button>
                  <Button onClick={() => void remove(take.id)}>{fr.freePlay.yes}</Button>
                </span>
              ) : (
                <span className="take-actions">
                  <Button onClick={() => void toggle(take)}>
                    <Icon name={playing === take.id ? 'pause' : 'play'} />
                    {playing === take.id ? fr.freePlay.stop : fr.freePlay.listen}
                  </Button>
                  <Button variant="quiet" onClick={() => setAsking(take.id)}>
                    {fr.freePlay.delete}
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Room({ profile, settings }: { profile: Profile; settings: Settings }) {
  const instrument = profile.instrument;
  const preferred = settings.preferredSource ?? 'touch';
  const source: InputSource = isVirtual(preferred) ? 'touch' : preferred;
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [takes, setTakes] = useState<Recording[] | 'error' | null>(null);
  const [lowMidi, setLowMidi] = useState<number | null>(null);
  const active = useRef(false);
  const count = useRef(0);
  const frame = useRef<((renderer: StageRenderer) => void) | null>(null);

  const push = useCallback((event: PlayerEvent) => {
    if (!active.current) return;
    if (event.type !== 'off') count.current += 1;
    services.recorder.push(event);
  }, []);
  const { pressed, start, error, clearError } = useNotes(source, instrument, push, undefined, true);

  useEffect(() => {
    frame.current = (renderer) => renderer.draw(null, 'full', pressed.current);
  }, [pressed]);

  const reload = useCallback(() => {
    services.progress
      .listRecordings()
      .then((list) => setTakes([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))))
      .catch(() => setTakes('error'));
  }, []);
  useEffect(() => reload(), [reload]);

  useEffect(() => {
    if (!recording) return;
    const began = Date.now();
    // Affichage seulement : la durée gardée vient de l'enregistreur.
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - began) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(
    () => () => {
      if (active.current) services.recorder.stop();
      active.current = false;
    },
    [],
  );

  const toggleRecord = async () => {
    setNotice(null);
    if (!recording) {
      await services.audio.unlock();
      if (source === 'mic' && !listening) {
        if (!(await start(useApp.getState().devices.mic))) return;
        setListening(true);
      }
      services.recorder.stopPlayback();
      services.recorder.start(instrument);
      count.current = 0;
      active.current = true;
      setSeconds(0);
      setRecording(true);
      return;
    }
    active.current = false;
    setRecording(false);
    const take = services.recorder.stop();
    if (count.current === 0) return setNotice(fr.freePlay.nothing);
    try {
      await services.progress.saveRecording(take);
      reload();
    } catch {
      setNotice(fr.freePlay.saveError);
    }
  };

  const listen = async () => {
    await services.audio.unlock();
    if (await start(useApp.getState().devices.mic)) setListening(true);
  };

  const choose = (next: InputSource) => {
    clearError();
    setListening(false);
    void useApp.getState().updateSettings({ preferredSource: next });
  };

  const view = useMemo(() => ({ lowMidi }), [lowMidi]);
  const shift = (step: number) =>
    setLowMidi((low) => Math.min(HIGHEST, Math.max(LOWEST, (low ?? (window.innerWidth >= 720 ? 48 : 60)) + step)));

  return (
    <>
      <div className="free-head">
        <h1>
          {fr.freePlay.title} · {fr.instrument[instrument]}
        </h1>
        <p>{fr.freePlay.text}</p>
      </div>

      {error && (
        <InputErrorPanel
          error={error}
          source={source}
          onRetry={() => void listen()}
          onChoose={choose}
          lostNote={recording ? fr.lostNote.recording : undefined}
        />
      )}
      {notice && <Notice tone="warning">{notice}</Notice>}

      <div className="free-bar">
        <Button variant="primary" className="btn-big" onClick={() => void toggleRecord()}>
          <span className={recording ? 'rec rec-on' : 'rec'} aria-hidden="true" />
          {recording ? fr.freePlay.stopRecord : fr.freePlay.record}
        </Button>
        {recording && <strong role="timer">{fr.freePlay.recording(seconds)}</strong>}
        <label className="field">
          <span>{fr.stage.input}</span>
          <select value={source} disabled={recording} onChange={(e) => choose(e.target.value as InputSource)}>
            {availableSources().map((name) => (
              <option key={name} value={name}>
                {fr.source[name]}
              </option>
            ))}
          </select>
        </label>
        {source === 'mic' && !listening && <Button onClick={() => void listen()}>{fr.freePlay.startMic}</Button>}
        {source === 'mic' && listening && <span role="status">{fr.freePlay.micOn}</span>}
        {instrument === 'piano' && (
          <div className="octave" role="group" aria-label={fr.freePlay.octave}>
            <Button onClick={() => shift(-12)} disabled={lowMidi === LOWEST}>
              {fr.freePlay.lower}
            </Button>
            <Button onClick={() => shift(12)} disabled={lowMidi === HIGHEST}>
              {fr.freePlay.higher}
            </Button>
          </div>
        )}
      </div>

      <div className={`free-stage free-stage-${instrument}`}>
        <StageCanvas
          instrument={instrument}
          chart={null}
          view={view}
          label={fr.stage.stageLabel(fr.instrument[instrument])}
          frame={frame}
        />
      </div>
      {isVirtual(source) && instrument === 'piano' && <p className="free-hint">{fr.stage.exploreKeys}</p>}

      <section className="free-takes" aria-labelledby="takes-title">
        <h2 id="takes-title" tabIndex={-1}>{fr.freePlay.takes}</h2>
        {takes === null ? (
          <p role="status">{fr.freePlay.loading}</p>
        ) : takes === 'error' ? (
          <Notice tone="danger">
            <p>{fr.freePlay.loadError}</p>
            <div className="actions">
              <Button onClick={reload}>{fr.common.retry}</Button>
            </div>
          </Notice>
        ) : (
          <Takes takes={takes} onChange={reload} />
        )}
      </section>
    </>
  );
}

export default function FreePlayScreen() {
  return (
    <ProfileGate className="page page-lesson free" lit={false}>
      {(profile, settings) => <Room key={profile.instrument} profile={profile} settings={settings} />}
    </ProfileGate>
  );
}
