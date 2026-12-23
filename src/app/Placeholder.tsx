import { href, ROUTES, type RouteName, type ScreenProps } from './router';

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
    <main>
      <h1>{TITLES[name]}</h1>
      {param && <p>{param}</p>}
      <p>Page en construction.</p>
      <nav aria-label="Pages">
        <ul>
          {(Object.keys(ROUTES) as RouteName[]).map((route) => (
            <li key={route}>
              <a href={href(route)}>{TITLES[route]}</a>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
