import { useEffect, useRef, useState } from 'react';
import { services } from '../../app/services';
import type { InputError, TunerReading } from '../../contracts';
import { fr } from '../../i18n/fr';
import { noteName } from '../../i18n/notes';
import { Button, Notice } from '../../ui';
import { toInputError } from '../inputs';
import { useApp } from '../store';

/** Cordes à vide, de la 6 à la 1. */
const OPEN_STRINGS = [40, 45, 50, 55, 59, 64];
const IN_TUNE_CENTS = 5;

/** Accordeur : les lectures arrivent vite, elles sont écrites dans le DOM sans rendu React. */
export function Tuning({ deviceId, strings = true }: { deviceId?: string; /** Rappel des cordes de la guitare. */ strings?: boolean }) {
  const noteNames = useApp((s) => s.settings?.noteNames);
  const [error, setError] = useState<InputError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const note = useRef<HTMLParagraphElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const advice = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let cancelled = false;
    const show = (reading: TunerReading | null) => {
      if (!note.current || !needle.current || !advice.current) return;
      note.current.textContent = reading ? noteName(reading.midi, noteNames) : '—';
      needle.current.style.setProperty('--offset', String(reading ? reading.cents / 50 : 0));
      const text = !reading
        ? strings
          ? fr.onboarding.tuneWaiting
          : fr.tools.tunerAny
        : Math.abs(reading.cents) <= IN_TUNE_CENTS
          ? fr.onboarding.tuneGood
          : reading.cents < 0
            ? fr.onboarding.tuneLow
            : fr.onboarding.tuneHigh;
      if (advice.current.textContent !== text) advice.current.textContent = text;
    };
    const fail = (reason: unknown) => {
      if (!cancelled) setError(toInputError(reason));
    };
    const offReading = services.tuner.subscribe(show);
    const offError = services.tuner.onError(fail);
    services.tuner.start(deviceId).catch(fail);
    return () => {
      cancelled = true;
      offReading();
      offError();
      services.tuner.stop();
    };
  }, [deviceId, noteNames, attempt, strings]);

  return (
    <div className="panel tuner">
      {error && (
        <Notice tone="danger">
          <p>
            <strong>{fr.inputError[error.code].title}.</strong> {fr.inputError[error.code].text}
          </p>
          <div className="actions">
            <Button
              onClick={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}
            >
              {fr.common.retry}
            </Button>
          </div>
        </Notice>
      )}
      <p>{strings ? fr.onboarding.tuneText : fr.tools.tunerAny}</p>
      {strings && (
        <p>
          <strong>{OPEN_STRINGS.map((midi) => noteName(midi, noteNames)).join(' · ')}</strong>
        </p>
      )}
      <p className="tuner-note" ref={note}>
        —
      </p>
      <div className="tuner-scale" aria-hidden="true">
        <div className="tuner-needle" ref={needle} />
      </div>
      <p ref={advice} role="status">
        {fr.onboarding.tuneWaiting}
      </p>
    </div>
  );
}
