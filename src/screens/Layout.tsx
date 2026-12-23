import { useEffect, useRef, type ReactNode } from 'react';
import { href, useRoute } from '../app/router';
import { services } from '../app/services';
import { fr } from '../i18n/fr';
import { Notice } from '../ui';
import { useApp } from './store';
import './screens.css';

const NAV: (keyof typeof fr.nav)[] = ['home', 'adventure', 'songs', 'freePlay', 'miniGames', 'tools', 'settings'];

export default function Layout({ children }: { children: ReactNode }) {
  const { name, param } = useRoute();
  const load = useApp((s) => s.load);
  const firstLaunch = useApp((s) => s.settings?.preferredSource === null);
  // Lu après le chargement : stockage refusé, les progrès ne survivront pas.
  const lost = useApp((s) => s.status === 'ready' && !services.progress.isPersistent());
  const previous = useRef(`${name}/${param ?? ''}`);
  // En jeu et au premier lancement, pas de menu : une seule chose à faire.
  const playing = name === 'lesson' || (param !== undefined && (name === 'songs' || name === 'miniGames'));
  const focused = playing || (name === 'home' && firstLaunch);

  useEffect(() => {
    void load();
  }, [load]);

  // Le son ne peut démarrer que sur un geste : le premier clic ou la première touche suffit.
  useEffect(() => {
    const unlock = () => void services.audio.unlock();
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
  }, []);

  // Après un changement de page, lecteur d'écran et clavier repartent du titre.
  useEffect(() => {
    const route = `${name}/${param ?? ''}`;
    if (previous.current === route) return;
    previous.current = route;
    const title = document.querySelector<HTMLElement>('main h1');
    title?.setAttribute('tabindex', '-1');
    title?.focus();
  }, [name, param]);

  return (
    <>
      <button type="button" className="btn skip" onClick={() => document.getElementById('contenu')?.focus()}>
        {fr.app.skip}
      </button>
      {/* En jeu, la barre du jeu remplace l'en-tête : la scène garde toute la hauteur. */}
      {!playing && (
        <header className="top">
          <a className="brand" href="#/">
            <img src="/icons/icon.svg" alt="" />
            {fr.app.name}
          </a>
          {!focused && (
            <nav aria-label={fr.app.nav}>
              <ul>
                {NAV.map((route) => (
                  <li key={route}>
                    <a href={href(route)} aria-current={name === route ? 'page' : undefined}>
                      {fr.nav[route]}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </header>
      )}
      {lost && !playing && (
        <div className="not-saved">
          <Notice tone="warning">{fr.home.notSaved}</Notice>
        </div>
      )}
      {children}
    </>
  );
}
