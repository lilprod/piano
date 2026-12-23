import { useState } from 'react';
import type { Chart, RunResult } from '../../contracts';
import { fr } from '../../i18n/fr';
import { Scene } from '../../ui';
import { GameHead } from '../play/GameHead';
import { PlayStage } from '../play/PlayStage';
import { Results } from '../play/Results';
import { useSave } from '../play/useSave';

export const HUB = '#/mini-jeux';

/** Mini-jeu joué sur la scène : le moteur juge, le morceau est celui qui a été tiré. */
export function RunGame({ title, chart, onReplay }: { title: string; chart: Chart; onReplay(): void }) {
  const [result, setResult] = useState<RunResult | null>(null);
  const { save, record } = useSave();

  return (
    <>
      {result && <Scene />}
      <GameHead title={title} back={HUB} />
      {result ? (
        <Results
          result={result}
          save={save}
          onRetrySave={() => void record(result, chart)}
          onReplay={onReplay}
          replayLabel={fr.mini.replay}
          exit={{ href: HUB, label: fr.mini.back }}
        />
      ) : (
        <PlayStage
          chart={chart}
          mode="flow"
          speed={1}
          aid="full"
          onFinish={(run) => {
            setResult(run);
            void record(run, chart);
          }}
        />
      )}
    </>
  );
}
