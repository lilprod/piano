import { fr } from '../../i18n/fr';
import { Icon, LinkButton } from '../../ui';

/** Barre d'un écran de jeu : elle remplace l'en-tête, comme en leçon. */
export function GameHead({ title, back }: { title: string; back: string }) {
  return (
    <header className="lesson-head">
      <LinkButton href={back} variant="quiet">
        <Icon name="close" /> <span className="btn-text">{fr.lesson.quit}</span>
      </LinkButton>
      <h1>{title}</h1>
    </header>
  );
}
