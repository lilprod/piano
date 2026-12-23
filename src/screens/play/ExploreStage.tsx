import { useEffect, useRef } from 'react';
import type { InputSource, Instrument, StageRenderer } from '../../contracts';
import { fr } from '../../i18n/fr';
import { InputErrorPanel } from '../InputErrorPanel';
import { isVirtual } from '../inputs';
import { useApp } from '../store';
import { StageCanvas } from './StageCanvas';
import { useNotes } from './useNotes';

/** Instrument seul, avec des notes mises en évidence, à essayer librement. */
export function ExploreStage({
  instrument,
  highlight,
  source,
}: {
  instrument: Instrument;
  highlight: number[];
  source: InputSource;
}) {
  // Écran et clavier toujours ; le piano branché aussi. Le micro n'est pas ouvert ici.
  const heard = source === 'midi' ? 'midi' : 'touch';
  const { pressed, start, error, clearError } = useNotes(heard, instrument, undefined, undefined, true);
  const frame = useRef<((renderer: StageRenderer) => void) | null>(null);

  useEffect(() => {
    frame.current = (renderer) => renderer.draw(null, 'full', new Set([...highlight, ...pressed.current]));
  });

  return (
    <div className="stage stage-explore">
      {error && (
        <InputErrorPanel
          error={error}
          source={heard}
          onRetry={() => void start(useApp.getState().devices[heard])}
          onChoose={(next) => {
            clearError();
            void useApp.getState().updateSettings({ preferredSource: next });
          }}
        />
      )}
      <div className="stage-set">
        <StageCanvas instrument={instrument} chart={null} label={fr.stage.stageLabel(fr.instrument[instrument])} frame={frame} />
      </div>
      <p className="stage-status">
        <strong>{instrument === 'piano' ? fr.lesson.exploreHint : fr.lesson.exploreHintGuitar}</strong>{' '}
        {isVirtual(source) && instrument === 'piano' && fr.stage.exploreKeys}
      </p>
    </div>
  );
}
