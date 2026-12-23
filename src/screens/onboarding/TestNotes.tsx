import { useCallback, useEffect, useState } from 'react';
import type { InputSource, Instrument, PlayerEvent } from '../../contracts';
import { fr } from '../../i18n/fr';
import { noteName } from '../../i18n/notes';
import { Button } from '../../ui';
import { InputErrorPanel } from '../InputErrorPanel';
import { useNotes } from '../play/useNotes';
import { useApp } from '../store';

const NEEDED = 3;

export function TestNotes({
  source,
  instrument,
  onContinue,
  onChoose,
}: {
  source: InputSource;
  instrument: Instrument;
  onContinue(): void;
  onChoose(source: InputSource): void;
}) {
  const noteNames = useApp((s) => s.settings?.noteNames);
  const [heard, setHeard] = useState<string[]>([]);
  const onEvent = useCallback(
    (event: PlayerEvent) => {
      const name = event.type === 'on' ? noteName(event.midi, noteNames) : event.type === 'chord' ? event.name : null;
      if (name) setHeard((list) => (list.length < NEEDED ? [...list, name] : list));
    },
    [noteNames],
  );
  const { start, error } = useNotes(source, instrument, onEvent);
  const connect = useCallback(() => start(useApp.getState().devices[source]), [start, source]);

  useEffect(() => {
    void connect();
  }, [connect]);

  const done = heard.length >= NEEDED;

  return (
    <div className="panel">
      {error && <InputErrorPanel error={error} source={source} onRetry={() => void connect()} onChoose={onChoose} />}
      <p>{fr.onboarding.testText}</p>
      <ol className="slots">
        {Array.from({ length: NEEDED }, (_, i) => (
          <li key={i} className={heard[i] ? 'slot slot-filled' : 'slot'}>
            <span className="visually-hidden">{fr.onboarding.testSlot(i + 1)} : </span>
            {heard[i] ?? '?'}
          </li>
        ))}
      </ol>
      <p role="status">
        {done ? fr.onboarding.testOk : heard.length > 0 ? fr.onboarding.testHeard(heard.at(-1)!) : fr.onboarding.testHelp}
      </p>
      {source === 'mic' && <p className="muted">{fr.onboarding.headphones}</p>}
      <div className="actions">
        <Button variant={done ? 'primary' : 'default'} onClick={onContinue}>
          {done ? fr.onboarding.firstLesson : fr.common.skip}
        </Button>
      </div>
    </div>
  );
}
