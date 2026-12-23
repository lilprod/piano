import { useEffect, useRef, useState, type ReactNode } from 'react';
import { navigate } from '../../app/router';
import { services } from '../../app/services';
import type { InputDevice, InputError, InputSource, Instrument } from '../../contracts';
import { fr } from '../../i18n/fr';
import { Art, Button, Icon, Mascot, Notice, type ArtName } from '../../ui';
import { InputErrorPanel } from '../InputErrorPanel';
import { toInputError } from '../inputs';
import { orderedLessons } from '../lessons';
import { useApp } from '../store';
import { TestNotes } from './TestNotes';
import { Tuning } from './Tuning';

type Step = 'instrument' | 'have' | 'connect' | 'plug' | 'tune' | 'test';

function Choice({
  art,
  title,
  hint,
  onClick,
  disabled,
}: {
  art: ArtName;
  title: string;
  hint: string;
  onClick(): void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="choice" onClick={onClick} disabled={disabled}>
      <Art name={art} />
      <span className="choice-title">{title}</span>
      <span className="choice-hint">{hint}</span>
    </button>
  );
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </>
  );
}

/** Instrument, puis branchement, accordage et essai de 3 notes, puis première leçon. */
export function Onboarding({ onDone }: { onDone(): void }) {
  const [step, setStep] = useState<Step>('instrument');
  const [instrument, setInstrument] = useState<Instrument>('piano');
  const [source, setSource] = useState<InputSource>('mic');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<InputError | null>(null);
  const [devices, setDevices] = useState<InputDevice[]>([]);
  const deviceId = useApp((s) => s.devices[source]);

  const finish = async (chosen: InputSource) => {
    await useApp.getState().updateSettings({ preferredSource: chosen });
    onDone();
    const first = orderedLessons(instrument)[0];
    if (first) navigate('lesson', first.id);
  };

  const chooseInstrument = (next: Instrument) => {
    setInstrument(next);
    void useApp.getState().setInstrument(next);
    setStep('have');
  };

  const open = (next: InputSource) => {
    if (next === 'touch') return void finish(next);
    setSource(next);
    setError(null);
    setDevices([]);
    // Le piano a sa page d'aide au branchement ; le micro demande tout de suite l'autorisation.
    if (next === 'midi') setStep('plug');
    else void connectTo(next);
  };

  const connectTo = async (next: InputSource) => {
    setError(null);
    setBusy(true);
    try {
      await services.audio.unlock();
      const adapter = services.inputs[next];
      if (!adapter.isSupported()) throw { code: 'unsupported' } satisfies InputError;
      // Démarrer puis arrêter : c'est ici que le navigateur demande l'autorisation.
      await adapter.start(useApp.getState().devices[next]);
      adapter.stop();
      const list = await adapter.listDevices();
      if (list.length === 0) throw { code: 'no-device' } satisfies InputError;
      setDevices(list);
      // Pour le piano, on montre d'abord le nom trouvé.
      if (next !== 'midi') setStep(instrument === 'guitar' ? 'tune' : 'test');
    } catch (reason) {
      setError(toInputError(reason));
    } finally {
      setBusy(false);
    }
  };

  const midi = services.inputs.midi.isSupported();
  const mic = services.inputs.mic.isSupported();
  const picker = devices.length > 1 && (
    <label className="field">
      <span>{fr.onboarding.device}</span>
      <select value={deviceId ?? devices[0]?.id} onChange={(e) => useApp.getState().setDevice(source, e.target.value)}>
        {devices.map((device) => (
          <option key={device.id} value={device.id}>
            {device.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="onboarding">
      <Mascot mood={step === 'instrument' || devices.length > 0 ? 'happy' : 'idle'} />
      {step === 'instrument' && (
        <Question key="instrument" title={fr.onboarding.welcome}>
          <p className="lead">{fr.onboarding.chooseInstrument}</p>
          <div className="choices">
            <Choice art="piano" title={fr.instrument.piano} hint={fr.onboarding.pianoHint} onClick={() => chooseInstrument('piano')} />
            <Choice art="guitar" title={fr.instrument.guitar} hint={fr.onboarding.guitarHint} onClick={() => chooseInstrument('guitar')} />
          </div>
        </Question>
      )}

      {step === 'have' && (
        <Question key="have" title={fr.onboarding.haveTitle}>
          <div className="choices">
            <Choice art={instrument} title={fr.onboarding.haveYes} hint={fr.onboarding.haveYesHint} onClick={() => setStep('connect')} />
            <Choice art="screen" title={fr.onboarding.haveNo} hint={fr.onboarding.haveNoHint} onClick={() => void finish('touch')} />
          </div>
          <div className="actions">
            <Button variant="quiet" onClick={() => setStep('instrument')}>
              {fr.common.back}
            </Button>
          </div>
        </Question>
      )}

      {step === 'connect' && (
        <Question key="connect" title={fr.onboarding.connectTitle}>
          {error && (
            <InputErrorPanel error={error} source={source} onRetry={() => void connectTo(source)} onChoose={open} />
          )}
          {busy && <p role="status">{fr.onboarding.connecting}</p>}
          {instrument === 'piano' && !midi && <Notice>{fr.onboarding.midiUnsupported}</Notice>}
          {!mic && <Notice tone="warning">{fr.onboarding.micUnsupported}</Notice>}
          <div className="choices">
            {instrument === 'piano' && (
              <Choice art="cable" title={fr.source.midi} hint={fr.onboarding.midiHint} disabled={!midi || busy} onClick={() => open('midi')} />
            )}
            <Choice art="mic" title={fr.source.mic} hint={fr.onboarding.micHint} disabled={!mic || busy} onClick={() => open('mic')} />
          </div>
          <div className="actions">
            <Button variant="quiet" onClick={() => setStep('have')}>
              {fr.common.back}
            </Button>
            <Button variant="quiet" onClick={() => void finish('touch')}>
              {fr.common.playOnScreen}
            </Button>
          </div>
        </Question>
      )}

      {step === 'plug' && (
        <Question key="plug" title={fr.onboarding.plugTitle}>
          <ol className="steps">
            {fr.onboarding.plugSteps.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ol>
          {error && <InputErrorPanel error={error} source="midi" onRetry={() => void connectTo('midi')} onChoose={open} />}
          {busy && <p role="status">{fr.onboarding.connecting}</p>}
          {devices.length > 0 && (
            <Notice tone="success">{fr.onboarding.detected((devices.find((d) => d.id === deviceId) ?? devices[0]!).label)}</Notice>
          )}
          {picker}
          <div className="actions">
            {devices.length > 0 ? (
              <Button variant="primary" onClick={() => setStep('test')}>
                {fr.onboarding.test}
              </Button>
            ) : (
              <Button variant="primary" disabled={busy} onClick={() => void connectTo('midi')}>
                <Icon name="cable" /> {fr.onboarding.search}
              </Button>
            )}
            <Button variant="quiet" onClick={() => setStep('connect')}>
              {fr.common.back}
            </Button>
          </div>
        </Question>
      )}

      {step === 'tune' && (
        <Question key="tune" title={fr.onboarding.tuneTitle}>
          {picker}
          <Tuning deviceId={deviceId} />
          <div className="actions">
            <Button variant="primary" onClick={() => setStep('test')}>
              {fr.onboarding.tuneDone}
            </Button>
            <Button variant="quiet" onClick={() => setStep('connect')}>
              {fr.common.back}
            </Button>
          </div>
        </Question>
      )}

      {step === 'test' && (
        <Question key="test" title={fr.onboarding.testTitle}>
          {picker}
          <TestNotes
            key={`${source}-${deviceId}`}
            source={source}
            instrument={instrument}
            onContinue={() => void finish(source)}
            onChoose={open}
          />
          <div className="actions">
            <Button variant="quiet" onClick={() => setStep('connect')}>
              {fr.common.back}
            </Button>
          </div>
        </Question>
      )}
    </div>
  );
}
