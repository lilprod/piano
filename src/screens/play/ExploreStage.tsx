import { useEffect, useRef } from 'react';
import type { InputSource, Instrument, StageRenderer } from '../../contracts';
import { fr } from '../../i18n/fr';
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
  const { pressed } = useNotes(source === 'midi' ? 'midi' : 'touch', instrument, undefined, undefined, true);
  const frame = useRef<((renderer: StageRenderer) => void) | null>(null);

  useEffect(() => {
    frame.current = (renderer) => renderer.draw(null, 'full', new Set([...highlight, ...pressed.current]));
  });

  return (
    <div className="stage stage-explore">
      <StageCanvas instrument={instrument} chart={null} label={fr.stage.stageLabel(fr.instrument[instrument])} frame={frame} />
      <p className="stage-status">{fr.stage.exploreKeys}</p>
    </div>
  );
}
