import { useCallback, useEffect, useRef, useState } from 'react';
import { services } from '../../app/services';
import type { Chart, PlayContext, PlayerEvent, RunResult } from '../../contracts';
import { fr } from '../../i18n/fr';
import { noteName } from '../../i18n/notes';
import { Button, Icon, Mascot, Scene, StepKeys } from '../../ui';
import { InputErrorPanel } from '../InputErrorPanel';
import { GameHead } from '../play/GameHead';
import { Results } from '../play/Results';
import { useNotes } from '../play/useNotes';
import { useSave } from '../play/useSave';
import { useApp } from '../store';
import { answerChoices, earResult, sameNote } from './logic';
import { HUB } from './RunGame';

/** Écouter, puis retrouver la note : par les boutons, le clavier ou le piano branché. */
export function EarGame({ title, chart, onReplay }: { title: string; chart: Chart; onReplay(): void }) {
  // Au micro, le son de la question serait entendu comme une réponse : boutons seulement.
  const midi = useApp((s) => s.settings?.preferredSource === 'midi');
  const noteNames = useApp((s) => s.settings?.noteNames);
  const [index, setIndex] = useState(0);
  const [heard, setHeard] = useState(false);
  const [wrong, setWrong] = useState<number | null>(null);
  const [found, setFound] = useState(false);
  const [firstTry, setFirstTry] = useState<boolean[]>([]);
  const [result, setResult] = useState<RunResult | null>(null);
  const { save, record } = useSave();
  const context = useRef<PlayContext>(midi ? 'real' : 'virtual');
  const primary = useRef<HTMLButtonElement>(null);
  const expected = chart.notes[index]!.midi;

  const play = async (note: number) => {
    await services.audio.unlock();
    const now = services.audio.context.currentTime;
    services.audio.noteOn(chart.instrument, note, 0.8, now);
    services.audio.noteOff(chart.instrument, note, now + 1);
    setHeard(true);
  };

  const answer = (note: number, from: PlayContext) => {
    if (!heard || found || result) return;
    if (from === 'virtual') context.current = 'virtual';
    const right = sameNote(note, expected);
    // Seul le premier essai compte.
    if (firstTry[index] === undefined) setFirstTry([...firstTry, right]);
    setFound(right);
    setWrong(right ? null : note % 12);
  };

  const latest = useRef(answer);
  useEffect(() => {
    latest.current = answer;
  });
  const onEvent = useCallback((event: PlayerEvent) => {
    if (event.type === 'on') latest.current(event.midi, event.source === 'midi' ? 'real' : 'virtual');
  }, []);
  const source = midi ? 'midi' : 'touch';
  const { start, error, clearError } = useNotes(source, chart.instrument, onEvent, undefined, true);

  useEffect(() => primary.current?.focus(), [found, index]);

  const next = () => {
    if (index + 1 >= chart.notes.length) {
      const run = earResult(chart, firstTry, context.current);
      setResult(run);
      void record(run, chart);
      return;
    }
    setIndex(index + 1);
    setFound(false);
    setWrong(null);
    void play(chart.notes[index + 1]!.midi);
  };

  return (
    <>
      <Scene />
      <GameHead title={title} back={HUB} />
      {result ? (
        <Results
          result={result}
          save={save}
          onRetrySave={() => void record(result, chart)}
          onReplay={onReplay}
          replayLabel={fr.mini.replay}
          missedTitle={fr.mini.earMissed}
          exit={{ href: HUB, label: fr.mini.back }}
        />
      ) : (
        <div className="ear">
          {error && (
            <InputErrorPanel
              error={error}
              source={source}
              onRetry={() => void start(useApp.getState().devices[source])}
              onChoose={(next) => {
                clearError();
                void useApp.getState().updateSettings({ preferredSource: next });
              }}
            />
          )}
          <h2>{fr.mini.question(index + 1, chart.notes.length)}</h2>
          <StepKeys current={index + 1} total={chart.notes.length} />
          <Mascot mood={found ? 'happy' : wrong !== null ? 'cheer' : 'idle'} />
          <div className="ear-actions">
            {found ? (
              <Button key="next" ref={primary} variant="primary" className="btn-big" onClick={next}>
                {index + 1 < chart.notes.length ? fr.mini.next : fr.mini.finish}
              </Button>
            ) : (
              <Button key="listen" ref={primary} variant="primary" className="btn-big" onClick={() => void play(expected)}>
                <Icon name="play" /> {heard ? fr.mini.again : fr.mini.listen}
              </Button>
            )}
          </div>
          <p className="ear-feedback" role="status">
            {found ? fr.mini.right(noteName(expected, noteNames)) : wrong !== null ? fr.mini.wrong : fr.mini.pick}
          </p>
          <div className="ear-answers" role="group" aria-label={fr.mini.answers}>
            {answerChoices(chart.instrument).map((note) => (
              <button
                key={note}
                type="button"
                className={`ear-key${found && sameNote(note, expected) ? ' ear-right' : ''}${wrong === note % 12 ? ' ear-wrong' : ''}`}
                disabled={!heard || found}
                onClick={() => answer(note, 'virtual')}
              >
                {found && sameNote(note, expected) && <Icon name="check" />}
                {wrong === note % 12 && <Icon name="close" />}
                {noteName(note, noteNames)}
              </button>
            ))}
          </div>
          {midi && <p className="tool-note">{fr.mini.midiHint}</p>}
        </div>
      )}
    </>
  );
}
