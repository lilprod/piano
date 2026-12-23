import type { RouteName, ScreenProps } from './router';

const TITLES: Record<RouteName, string> = {
  home: 'Accueil',
  adventure: 'Aventure',
  lesson: 'Leçon',
  songs: 'Chansons',
  freePlay: 'Jeu libre',
  miniGames: 'Mini-jeux',
  tools: 'Outils',
  settings: 'Réglages',
};

/** Page provisoire, remplacée par l'écran correspondant de src/screens/. */
export function Placeholder({ name, param }: ScreenProps & { name: RouteName }) {
  return (
    <main id="contenu" tabIndex={-1}>
      <h1>{TITLES[name]}</h1>
      {param && <p>{param}</p>}
      <p>Page en construction.</p>
    </main>
  );
}
