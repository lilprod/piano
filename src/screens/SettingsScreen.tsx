import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { services } from '../app/services';
import type { InputSource, Profile, Settings, StageRenderer } from '../contracts';
import { fr } from '../i18n/fr';
import { Button, Notice } from '../ui';
import { availableSources } from './common/sources';
import { ProfileGate } from './common/ProfileGate';
import { isVirtual } from './inputs';
import { StageCanvas } from './play/StageCanvas';
import { useApp } from './store';
import './screens.css';
import './settings.css';

type Feedback = { tone: 'success' | 'danger'; text: string } | null;

/** Aperçu de l'instrument : noms des notes et sens du manche se voient tout de suite. */
function Preview({ profile }: { profile: Profile }) {
  const frame = useRef<((renderer: StageRenderer) => void) | null>(null);
  useEffect(() => {
    frame.current = (renderer) => renderer.draw(null, 'full', new Set());
  }, []);
  return (
    <div className="settings-preview">
      <StageCanvas instrument={profile.instrument} chart={null} label={fr.settings.preview} frame={frame} />
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-group">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Sheet({ profile, settings }: { profile: Profile; settings: Settings }) {
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [saveError, setSaveError] = useState(false);
  const [pending, setPending] = useState<File | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => cancel.current?.focus(), [pending]);

  const update = (patch: Partial<Settings>) => {
    setSaveError(false);
    useApp
      .getState()
      .updateSettings(patch)
      .catch(() => setSaveError(true));
  };

  const tryVolume = async () => {
    await services.audio.unlock();
    const now = services.audio.context.currentTime;
    services.audio.noteOn(profile.instrument, 60, 0.8, now);
    services.audio.noteOff(profile.instrument, 60, now + 0.6);
  };

  const exportData = async () => {
    setFeedback(null);
    try {
      const url = URL.createObjectURL(new Blob([await services.progress.exportData()], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `musiquest-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setFeedback({ tone: 'success', text: fr.settings.exported });
    } catch {
      setFeedback({ tone: 'danger', text: fr.settings.exportError });
    }
  };

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    setPending(event.target.files?.[0] ?? null);
    // Le même fichier doit pouvoir être choisi à nouveau.
    event.target.value = '';
  };

  const importData = async (chosen: File) => {
    setPending(null);
    try {
      await services.progress.importData(await chosen.text());
      await useApp.getState().refresh();
      setFeedback({ tone: 'success', text: fr.settings.imported });
    } catch {
      setFeedback({ tone: 'danger', text: fr.settings.importError });
    }
  };

  const source: InputSource | '' = !settings.preferredSource
    ? ''
    : isVirtual(settings.preferredSource)
      ? 'touch'
      : settings.preferredSource;
  const percent = Math.round(settings.volume * 100);

  return (
    <>
      <h1>{fr.settings.title}</h1>
      {saveError && <Notice tone="danger">{fr.settings.saveError}</Notice>}
      <div className="panel sheet">
        <Group title={fr.settings.noteNames}>
          <div className="radios" role="radiogroup" aria-label={fr.settings.noteNames}>
            {(['solfege', 'letters'] as const).map((value) => (
              <label className="check" key={value}>
                <input type="radio" name="noteNames" checked={settings.noteNames === value} onChange={() => update({ noteNames: value })} />
                {fr.settings[value]}
              </label>
            ))}
          </div>
          <Preview profile={profile} />
        </Group>

        <Group title={fr.settings.volume}>
          <div className="settings-row">
            <input
              className="slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={percent}
              aria-label={fr.settings.volume}
              onChange={(e) => update({ volume: Number(e.target.value) / 100 })}
            />
            <output>{fr.settings.volumeValue(percent)}</output>
            <Button onClick={() => void tryVolume()}>{fr.settings.volumeTry}</Button>
          </div>
        </Group>

        <Group title={fr.settings.display}>
          <label className="check">
            <input type="checkbox" checked={settings.leftHanded} onChange={(e) => update({ leftHanded: e.target.checked })} />
            {fr.settings.leftHanded}
          </label>
          <label className="check">
            <input type="checkbox" checked={settings.reducedMotion} onChange={(e) => update({ reducedMotion: e.target.checked })} />
            {fr.settings.reducedMotion}
          </label>
        </Group>

        <Group title={fr.settings.source}>
          <label className="field">
            <span className="visually-hidden">{fr.settings.source}</span>
            <select value={source} onChange={(e) => update({ preferredSource: e.target.value as InputSource })}>
              {source === '' && <option value="">{fr.settings.noSource}</option>}
              {availableSources().map((name) => (
                <option key={name} value={name}>
                  {fr.source[name]}
                </option>
              ))}
            </select>
          </label>
          <p className="hint">{fr.settings.sourceHint}</p>
        </Group>

        <Group title={fr.settings.backup}>
          <p>{fr.settings.backupText}</p>
          <div className="settings-row">
            <Button onClick={() => void exportData()}>{fr.settings.exportData}</Button>
            <Button onClick={() => file.current?.click()}>{fr.settings.importData}</Button>
            <input ref={file} type="file" accept="application/json,.json" onChange={pick} hidden />
          </div>
          {pending && (
            <div className="confirm" role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-text">
              <h3 id="confirm-title">{fr.settings.confirmTitle}</h3>
              <p id="confirm-text">{fr.settings.confirmText(pending.name)}</p>
              <div className="settings-row">
                <Button ref={cancel} onClick={() => setPending(null)}>
                  {fr.settings.cancel}
                </Button>
                <Button onClick={() => void importData(pending)}>{fr.settings.confirm}</Button>
              </div>
            </div>
          )}
          {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
        </Group>
      </div>
      <p className="page-note">{fr.settings.limits}</p>
    </>
  );
}

export default function SettingsScreen() {
  return <ProfileGate>{(profile, settings) => <Sheet profile={profile} settings={settings} />}</ProfileGate>;
}
