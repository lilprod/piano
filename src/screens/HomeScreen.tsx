import { useState } from 'react';
import { href } from '../app/router';
import { services } from '../app/services';
import type { Instrument, Profile } from '../contracts';
import { fr } from '../i18n/fr';
import { Art, Button, Icon, LinkButton, Loading, Mascot, Scene, StateMessage } from '../ui';
import { nextLesson, orderedLessons } from './lessons';
import { Onboarding } from './onboarding/Onboarding';
import { useApp } from './store';
import './screens.css';

/** Proposé seulement quand il y a des notes à retravailler. */
function Review({ instrument }: { instrument: Instrument }) {
  if (!services.progress.reviewChart(instrument)) return null;
  return (
    <p className="home-review">
      <LinkButton href={href('songs', 'revision')}>{fr.home.review}</LinkButton>
    </p>
  );
}

function Dashboard({ profile }: { profile: Profile }) {
  const setInstrument = useApp((s) => s.setInstrument);
  const lessons = orderedLessons(profile.instrument);
  const next = nextLesson(profile, lessons);
  const other: Instrument = profile.instrument === 'piano' ? 'guitar' : 'piano';

  // Niveau n atteint à 100 × n × (n − 1) XP.
  const floor = 100 * profile.level * (profile.level - 1);
  const towardsNext = Math.min(1, Math.max(0, (profile.xp - floor) / (200 * profile.level)));

  return (
    <div className="hall">
      <header className="hall-head">
        <h1>{fr.home.title}</h1>
        <ul className="stats">
          <li>
            <strong>{fr.home.level(profile.level)}</strong>
            <span className="meter" aria-hidden="true">
              <span style={{ width: `${towardsNext * 100}%` }} />
            </span>
            {fr.home.xp(profile.xp)}
          </li>
          <li>
            <Icon name="flame" /> {fr.home.streak(profile.streak.days)}
          </li>
        </ul>
      </header>

      {next ? (
        <section className="marquee" aria-labelledby="next-title">
          <p className="eyebrow">{fr.home.next}</p>
          <h2 id="next-title">{next.title}</h2>
          <p>{next.goal}</p>
          <LinkButton href={href('lesson', next.id)} variant="primary" className="btn-big">
            <Icon name="play" /> {fr.home.start}
          </LinkButton>
          <Review instrument={profile.instrument} />
        </section>
      ) : lessons[0] ? (
        <section className="marquee">
          <h2>{fr.home.allDone}</h2>
          <LinkButton href={href('lesson', lessons[0].id)} variant="primary">
            {fr.home.again}
          </LinkButton>
          <Review instrument={profile.instrument} />
        </section>
      ) : (
        <section className="marquee">
          <h2>{fr.home.emptyTitle}</h2>
          <p>{fr.home.emptyText}</p>
        </section>
      )}

      <div className="hall-set">
        <Art name={profile.instrument} />
        <Mascot mood={next ? 'cheer' : 'happy'} />
      </div>

      <Button className="hall-switch" onClick={() => void setInstrument(other)}>
        <Icon name={other} /> {other === 'piano' ? fr.home.switchToPiano : fr.home.switchTo(fr.instrument[other])}
      </Button>
    </div>
  );
}

export default function HomeScreen() {
  const status = useApp((s) => s.status);
  const profile = useApp((s) => s.profile);
  const settings = useApp((s) => s.settings);
  const load = useApp((s) => s.load);
  // Premier lancement : aucune entrée choisie. Gardé jusqu'à la fin du parcours.
  const [onboarding, setOnboarding] = useState<boolean | null>(null);
  if (onboarding === null && settings) setOnboarding(settings.preferredSource === null);

  return (
    <main id="contenu" tabIndex={-1} className="page">
      <Scene />
      {status === 'error' ? (
        <StateMessage level={1} alert title={fr.loadError.title} text={fr.loadError.text}>
          <Button variant="primary" onClick={() => void load()}>
            {fr.common.retry}
          </Button>
        </StateMessage>
      ) : !profile || !settings || onboarding === null ? (
        <>
          <h1 className="visually-hidden">{fr.common.loading}</h1>
          <Loading />
        </>
      ) : onboarding ? (
        <Onboarding onDone={() => setOnboarding(false)} />
      ) : (
        <Dashboard profile={profile} />
      )}
    </main>
  );
}
