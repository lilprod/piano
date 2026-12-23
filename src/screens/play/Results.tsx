import { useEffect, useRef } from 'react';
import type { Judgement, RunResult, RunReward } from '../../contracts';
import { fr } from '../../i18n/fr';
import { Button, Fanfare, LinkButton, Mascot, Notice, Stars } from '../../ui';

export type SaveState = { status: 'saving' } | { status: 'saved'; reward: RunReward } | { status: 'error' };

const JUDGEMENTS: Judgement[] = ['perfect', 'good', 'ok', 'miss'];

export function Results({
  result,
  save,
  onRetrySave,
  onReplay,
  onSlower,
  onNext,
  replayLabel = fr.results.replay,
  missedTitle = fr.results.title[0],
  exit = { href: '#/', label: fr.common.home },
}: {
  result: RunResult;
  save: SaveState;
  onRetrySave(): void;
  onReplay(): void;
  onSlower?: () => void;
  onNext?: () => void;
  replayLabel?: string;
  /** Titre sans étoile, quand « ralentir » n'a pas de sens. */
  missedTitle?: string;
  /** Où l'on va quand on a fini : l'accueil, ou la liste d'où l'on vient. */
  exit?: { href: string; label: string };
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const passed = result.stars > 0;
  const reward = save.status === 'saved' ? save.reward : null;

  return (
    <section className="results" aria-labelledby="results-title">
      {passed && <Fanfare />}
      <Stars count={result.stars} />
      <h2 id="results-title" ref={title} tabIndex={-1}>
        {result.stars === 0 ? missedTitle : fr.results.title[result.stars]}
      </h2>
      <dl className="figures">
        <div>
          <dt>{fr.results.accuracy}</dt>
          <dd>{Math.round(result.accuracy * 100)} %</dd>
        </div>
        <div>
          <dt>{fr.results.maxCombo}</dt>
          <dd>{result.maxCombo}</dd>
        </div>
        {reward && reward.xpGained > 0 && (
          <div>
            <dt>{fr.results.xp}</dt>
            <dd>+{reward.xpGained}</dd>
          </div>
        )}
      </dl>
      <h3 className="visually-hidden">{fr.results.details}</h3>
      <ul className="tally">
        {JUDGEMENTS.map((judgement) => (
          <li key={judgement} className={`tally-${judgement}`}>
            <strong>{result.perNote.filter((note) => note.judgement === judgement).length}</strong>{' '}
            {fr.results.judgement[judgement]}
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
      <Mascot mood={passed ? 'happy' : 'cheer'} />
      <div className="actions">
        {onNext && (
          <Button variant="primary" onClick={onNext}>
            {fr.results.next}
          </Button>
        )}
        {/* Sans leçon suivante ouverte : on rentre si c'est réussi, on ralentit sinon. */}
        {passed && !onNext && save.status === 'saved' && (
          <LinkButton href={exit.href} variant="primary">
            {exit.label}
          </LinkButton>
        )}
        {onSlower && (
          <Button variant={passed ? 'default' : 'primary'} onClick={onSlower}>
            {fr.results.slower}
          </Button>
        )}
        <Button variant={passed || onSlower ? 'default' : 'primary'} onClick={onReplay}>
          {replayLabel}
        </Button>
        {(!passed || onNext || save.status !== 'saved') && (
          <LinkButton href={exit.href} variant="quiet">
            {exit.label}
          </LinkButton>
        )}
      </div>
    </section>
  );
}
