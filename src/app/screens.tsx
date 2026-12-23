import type { ComponentType, ReactNode } from 'react';
import { Placeholder } from './Placeholder';
import type { RouteName, ScreenProps } from './router';

/**
 * Les écrans de src/screens/ sont pris en compte automatiquement, sans toucher à src/app/ :
 * il suffit de créer le fichier au nom attendu, avec un export par défaut.
 */
const FILES: Record<RouteName, string> = {
  home: 'HomeScreen',
  adventure: 'AdventureScreen',
  lesson: 'LessonScreen',
  songs: 'SongsScreen',
  freePlay: 'FreePlayScreen',
  miniGames: 'MiniGamesScreen',
  tools: 'ToolsScreen',
  settings: 'SettingsScreen',
};

const modules = import.meta.glob<{ default: ComponentType<never> }>(
  ['../screens/*Screen.tsx', '../screens/Layout.tsx'],
  { eager: true },
);

function find<Props>(file: string): ComponentType<Props> | undefined {
  return modules[`../screens/${file}.tsx`]?.default as ComponentType<Props> | undefined;
}

function screenFor(name: RouteName): ComponentType<ScreenProps> {
  return find<ScreenProps>(FILES[name]) ?? ((props) => <Placeholder name={name} {...props} />);
}

/** Résolus une fois pour toutes : un composant ne doit pas être créé pendant un rendu. */
export const SCREENS = Object.fromEntries(
  (Object.keys(FILES) as RouteName[]).map((name) => [name, screenFor(name)]),
) as Record<RouteName, ComponentType<ScreenProps>>;

/** Habillage commun facultatif (navigation, premier lancement) : src/screens/Layout.tsx. */
export const Layout: ComponentType<{ children: ReactNode }> =
  find<{ children: ReactNode }>('Layout') ?? (({ children }) => <>{children}</>);
