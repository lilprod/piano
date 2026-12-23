import { useEffect, useRef } from 'react';
import type { Judgement, RunResult, RunReward } from '../../contracts';
import { fr } from '../../i18n/fr';
import { Button, Mascot, Notice, Stars } from '../../ui';

export type SaveState = { status: 'saving' } | { status: 'saved'; reward: RunReward } | { status: 'error' };

const JUDGEMENTS: Judgement[] = ['perfect', 'good', 'ok', 'miss'];

export function Results({
  result,
  save,
  onRetrySave,
  onReplay,
  onSlower,
  onNext,
}: {
  result: RunResult;
  save: SaveState;
  onRetrySave(): void;
  onReplay(): void;
  onSlower?: () => void;
  onNext?: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const passed = result.stars > 0;
  const reward = save.status === 'saved' ? save.reward : null;

  return (
    <section className="panel results" aria-labelledby="results-title">
      <Mascot mood={passed ? 'happy' : 'cheer'} />
      <h2 id="results-title" ref={title} tabIndex={-1}>
        {fr.results.title[result.stars]}
      </h2>
      <Stars count={result.stars} />
      <dl className="figures">
        <div>
          <dt>{fr.results.accuracy}</dt>
          <dd>{Math.round(result.accuracy * 100)} %</dd>
        </div>
        <div>
          <dt>{fr.results.maxCombo}</dt>
          <dd>{result.maxCombo}</dd>
        </div>
        {reward && (
          <div>
            <dt>{fr.results.xp}</dt>
            <dd>+{reward.xpGained}</dd>
          </div>
        )}
      </dl>
      <h3>{fr.results.details}</h3>
      <ul className="badge-line">
        {JUDGEMENTS.map((judgement) => (
          <li key={judgement} className="chip">
            {fr.results.judgement[judgement]} : {result.perNote.filter((note) => note.judgement === judgement).length}
          </li>
        ))}
      </ul>
      <p className="results-context">
        <strong>{result.context === 'real' ? fr.results.real : fr.results.virtual}.</strong>{' '}
        {result.context === 'virtual' && fr.results.tryReal}
      </p>
      {save.status === 'saving' && <p role="status">{fr.results.saving}</p>}
      {save.status === 'error' && (
        <Notice tone="danger">
          <p>{fr.results.saveError}</p>
          <div className="actions">
            <Button onClick={onRetrySave}>{fr.common.retry}</Button>
          </div>
        </Notice>
      )}
      {reward && reward.newBadges.length > 0 && <Notice tone="success">{fr.results.badges(reward.newBadges.length)}</Notice>}
      {reward && reward.unlockedLessonIds.length > 0 && <Notice tone="success">{fr.results.unlocked}</Notice>}
      <div className="actions">
        {onNext && (
          <Button variant="primary" onClick={onNext}>
            {fr.results.next}
          </Button>
        )}
        <Button onClick={onReplay}>{fr.results.replay}</Button>
        {onSlower && <Button onClick={onSlower}>{fr.results.slower}</Button>}
        <a className="btn btn-quiet" href="#/">
          {fr.common.home}
        </a>
      </div>
    </section>
  );
}
