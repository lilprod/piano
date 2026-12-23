import { useEffect, useRef, useState } from 'react';
import { services } from '../../app/services';
import type { InputSource, Settings } from '../../contracts';
import { fr } from '../../i18n/fr';
import { Button, Notice } from '../../ui';
import { availableSources, type ChoosableSource } from '../common/sources';
import { isVirtual, toInputError } from '../inputs';
import { useApp } from '../store';

type Outcome = { tone: 'success' | 'danger'; text: string } | null;

/** `measure` rejette une InputError ; `detail` précise « silencieux » ou « instable ». */
function failureText(reason: unknown): string {
  const { code, detail } = toInputError(reason);
  if (detail === 'calibration-silent') return fr.tools.failures.silent;
  if (detail === 'calibration-unstable') return fr.tools.failures.unstable;
  return fr.tools.failures[code];
}

/** Quitter l'écran interrompt la mesure, si l'implémentation le permet. */
const cancel = () => (services.calibrator as { cancel?(): void }).cancel?.();

export function LatencyTool({ settings }: { settings: Settings }) {
  const preferred = settings.preferredSource;
  const [source, setSource] = useState<ChoosableSource>(
    preferred === 'midi' || preferred === 'mic' ? preferred : 'touch',
  );
  const [measuring, setMeasuring] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const run = useRef(0);
  const deviceId = useApp((s) => s.devices[source]);

  useEffect(
    () => () => {
      run.current += 1;
      cancel();
    },
    [],
  );

  const store = (value: number) =>
    useApp.getState().updateSettings({ latencyMs: { ...settings.latencyMs, [source]: value } });

  const measure = async () => {
    const mine = ++run.current;
    setMeasuring(true);
    setOutcome(null);
    try {
      await services.audio.unlock();
      const value = Math.round(await services.calibrator.measure(source, isVirtual(source) ? undefined : deviceId));
      if (mine !== run.current) return;
      await store(value);
      setOutcome({ tone: 'success', text: fr.tools.measured(value) });
    } catch (reason) {
      if (mine !== run.current) return;
      setOutcome({ tone: 'danger', text: failureText(reason) });
    }
    setMeasuring(false);
  };

  const tap = () => {
    services.inputs.touch.press(60);
    window.setTimeout(() => services.inputs.touch.release(60), 80);
  };

  const current = Math.round(settings.latencyMs[source as InputSource] ?? 0);

  return (
    <div className="tool">
      <p>{fr.tools.latencyIntro}</p>
      <ol className="steps">
        <li>
          <div>
            <label className="field">
              <span>{fr.tools.step1}</span>
              <select
                value={source}
                disabled={measuring}
                onChange={(e) => {
                  setSource(e.target.value as ChoosableSource);
                  setOutcome(null);
                }}
              >
                {availableSources().map((name) => (
                  <option key={name} value={name}>
                    {fr.source[name]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </li>
        <li>
          <div>
            <strong>{fr.tools.step2}.</strong> {fr.tools.latencyListen}
          </div>
        </li>
        <li>
          <div>
            <strong>{fr.tools.step3}.</strong> {fr.tools.latencyPlay[source]}
          </div>
        </li>
      </ol>
      {measuring && source === 'touch' && (
        <Button
          className="btn-big"
          autoFocus
          onPointerDown={tap}
          onClick={(event) => event.detail === 0 && tap()}
        >
          {fr.tools.tap}
        </Button>
      )}
      {outcome && <Notice tone={outcome.tone}>{outcome.text}</Notice>}
      <p role="status">{measuring ? fr.tools.measuring : fr.tools.current(fr.source[source], current)}</p>
      <div className="tool-actions">
        <Button variant="primary" disabled={measuring} onClick={() => void measure()}>
          {fr.tools.measure}
        </Button>
        {current !== 0 && !measuring && (
          <Button
            variant="quiet"
            onClick={() => {
              setOutcome(null);
              void store(0);
            }}
          >
            {fr.tools.reset}
          </Button>
        )}
      </div>
    </div>
  );
}
