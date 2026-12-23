import { useSyncExternalStore } from 'react';

/** Routes par ancre (#/...) : aucune configuration serveur, fonctionne hors ligne. */
export const ROUTES = {
  home: '',
  adventure: 'aventure',
  lesson: 'lecon',
  songs: 'chansons',
  freePlay: 'jeu-libre',
  miniGames: 'mini-jeux',
  tools: 'outils',
  settings: 'reglages',
} as const;

export type RouteName = keyof typeof ROUTES;

export interface Route {
  name: RouteName;
  /** Second segment : identifiant de leçon (#/lecon/piano-1-1), de morceau, etc. */
  param?: string;
}

/** Propriétés reçues par chaque écran de src/screens/. */
export interface ScreenProps {
  param?: string;
}

export function parseRoute(hash: string): Route {
  const [segment = '', param] = hash.replace(/^#\/?/, '').split('/');
  const name = (Object.keys(ROUTES) as RouteName[]).find((key) => ROUTES[key] === segment);
  if (!name) return { name: 'home' };
  return param ? { name, param: decodeURIComponent(param) } : { name };
}

export function href(name: RouteName, param?: string): string {
  const suffix = param ? `/${encodeURIComponent(param)}` : '';
  return `#/${ROUTES[name]}${suffix}`;
}

export function navigate(name: RouteName, param?: string): void {
  window.location.hash = href(name, param);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));
}
