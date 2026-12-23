import type { ReactNode } from 'react';
import type { RunResult } from '../../contracts';
import { fr } from '../../i18n/fr';
import { Mascot } from '../../ui';

/** Fin d'un essai sans étoiles : un mot d'encouragement, puis la suite. */
export function PracticeEnd({ result, note, children }: { result: RunResult; note?: string; children: ReactNode }) {
  return (
    <div className="state">
      <Mascot mood={result.stars > 0 ? 'happy' : 'cheer'} />
      <div role="status">
        <p className="display">{result.stars > 0 ? fr.practice.great : fr.practice.almost}</p>
        <p className="lead">
          {fr.practice.text(Math.round(result.accuracy * 100))} {note}
        </p>
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
