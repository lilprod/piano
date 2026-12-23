import type { ReactNode } from 'react';
import type { Profile, Settings } from '../../contracts';
import { fr } from '../../i18n/fr';
import { Button, Loading, Scene, StateMessage } from '../../ui';
import { useApp } from '../store';

/** Attend le profil et les réglages : chargement, erreur, puis le contenu de l'écran. */
export function ProfileGate({
  className = 'page',
  lit = true,
  children,
}: {
  className?: string;
  /** Écran éclairé : le décor de théâtre est derrière. */
  lit?: boolean;
  children(profile: Profile, settings: Settings): ReactNode;
}) {
  const status = useApp((s) => s.status);
  const profile = useApp((s) => s.profile);
  const settings = useApp((s) => s.settings);
  const load = useApp((s) => s.load);

  return (
    <main id="contenu" tabIndex={-1} className={className}>
      {lit && <Scene />}
      {status === 'error' ? (
        <StateMessage level={1} alert title={fr.loadError.title} text={fr.loadError.text}>
          <Button variant="primary" onClick={() => void load()}>
            {fr.common.retry}
          </Button>
        </StateMessage>
      ) : !profile || !settings ? (
        <>
          <h1 className="visually-hidden">{fr.common.loading}</h1>
          <Loading />
        </>
      ) : (
        children(profile, settings)
      )}
    </main>
  );
}
