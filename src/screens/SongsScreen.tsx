import { useState } from 'react';
import { href, type ScreenProps } from '../app/router';
import { services } from '../app/services';
import type { Chart, Profile } from '../contracts';
import { fr } from '../i18n/fr';
import { LinkButton, Stars, StateMessage } from '../ui';
import { Difficulty } from './common/glyphs';
import { ProfileGate } from './common/ProfileGate';
import { Practice } from './songs/Practice';
import './screens.css';
import './songs.css';

/** « #/chansons/revision » : l'exercice construit à partir des notes les plus ratées. */
const REVIEW = 'revision';
const LIST = '#/chansons';

function Program({ profile }: { profile: Profile }) {
  const songs = services.content.songs(profile.instrument);
  const review = services.progress.reviewChart(profile.instrument);

  if (songs.length === 0 && !review) {
    return (
      <StateMessage level={1} title={fr.songs.emptyTitle} text={fr.songs.emptyText}>
        <LinkButton href="#/" variant="primary">
          {fr.common.home}
        </LinkButton>
      </StateMessage>
    );
  }

  return (
    <div className="songs">
      <h1>
        {fr.songs.title} · {fr.instrument[profile.instrument]}
      </h1>
      <div className="panel program">
        <h2>{fr.songs.program}</h2>
        {songs.length === 0 && <p>{fr.songs.emptyText}</p>}
        <ol>
          {songs.map((song) => {
            const stars = profile.lessons[song.id]?.stars;
            return (
              <li key={song.id}>
                <a className="song" href={href('songs', song.id)}>
                  <span className="song-title">{song.title}</span>
                  <Difficulty level={song.difficulty} label={fr.songs.difficulty(song.difficulty)} />
                  {stars && <Stars count={Math.max(stars.virtual, stars.real) as 0 | 1 | 2 | 3} />}
                </a>
              </li>
            );
          })}
        </ol>
        {review && (
          <p className="program-review">
            <a href={href('songs', REVIEW)}>{fr.songs.review}</a>
          </p>
        )}
      </div>
    </div>
  );
}

function Song({ id, profile }: { id: string; profile: Profile }) {
  // Lu une seule fois : la révision change dès qu'une partie est enregistrée.
  const [chart] = useState<Chart | null | undefined>(() =>
    id === REVIEW ? services.progress.reviewChart(profile.instrument) : services.content.chart(id),
  );
  if (!chart) {
    return (
      <StateMessage level={1} title={fr.songs.notFoundTitle} text={fr.songs.notFoundText}>
        <LinkButton href={LIST} variant="primary">
          {fr.songs.back}
        </LinkButton>
      </StateMessage>
    );
  }
  return <Practice chart={chart} back={LIST} />;
}

export default function SongsScreen({ param }: ScreenProps) {
  return (
    <ProfileGate className={param ? 'page page-lesson' : 'page'} lit={!param}>
      {(profile) => (param ? <Song id={param} profile={profile} /> : <Program profile={profile} />)}
    </ProfileGate>
  );
}
