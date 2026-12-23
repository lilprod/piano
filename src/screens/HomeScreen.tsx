import { useState } from 'react';
import { href } from '../app/router';
import type { Instrument, Profile } from '../contracts';
import { fr } from '../i18n/fr';
import { Button, LinkButton, Loading, Mascot, StateMessage } from '../ui';
import { nextLesson, orderedLessons } from './lessons';
import { Onboarding } from './onboarding/Onboarding';
import { useApp } from './store';
import './screens.css';

function Dashboard({ profile }: { profile: Profile }) {
  const setInstrument = useApp((s) => s.setInstrument);
  const lessons = orderedLessons(profile.instrument);
  const next = nextLesson(profile, lessons);
  const other: Instrument = profile.instrument === 'piano' ? 'guitar' : 'piano';

  return (
    <>
      <div className="speech">
        <Mascot mood="cheer" />
        <div>
          <h1>{fr.home.title}</h1>
          <ul className="badge-line">
            <li className="chip">{fr.instrument[profile.instrument]}</li>
            <li className="chip">{fr.home.level(profile.level)}</li>
            <li className="chip">{fr.home.xp(profile.xp)}</li>
            <li className="chip">{fr.home.streak(profile.streak.days)}</li>
          </ul>
        </div>
      </div>

      {next ? (
        <section className="panel panel-stage" aria-labelledby="next-title">
          <p className="eyebrow">{fr.home.next}</p>
          <h2 id="next-title">{next.title}</h2>
          <p>{next.goal}</p>
          <div className="actions">
            <LinkButton href={href('lesson', next.id)} variant="primary">
              {fr.home.start}
            </LinkButton>
          </div>
        </section>
      ) : lessons[0] ? (
        <StateMessage title={fr.home.allDone} text={fr.home.explore} mood="happy">
          <LinkButton href={href('lesson', lessons[0].id)}>{fr.home.again}</LinkButton>
        </StateMessage>
      ) : (
        <StateMessage title={fr.home.emptyTitle} text={fr.home.emptyText} />
      )}

      <div className="actions">
        <Button onClick={() => void setInstrument(other)}>{fr.home.switchTo(fr.instrument[other])}</Button>
      </div>
      <p className="muted">{fr.home.switchNote}</p>
    </>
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
