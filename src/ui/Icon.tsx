/** Pictogrammes maison (24 x 24), toujours accompagnés d'un texte. */
const PATHS = {
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
  restart: 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z',
  check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 20.6 7.4 19.2 6z',
  warning: 'M12 3 1.5 21h21zm-1 7h2v5h-2zm0 7h2v2h-2z',
  info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 9h2v6h-2zm0-4h2v2h-2z',
  mic: 'M12 15a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v7a3 3 0 0 0 3 3zm6-3a6 6 0 0 1-12 0H4a8 8 0 0 0 7 7.9V23h2v-3.100A8 8 0 0 0 20 12z',
  cable: 'M7 2h2v5h6V2h2v5h1v5a6 6 0 0 1-5 5.900V22h-2v-4.100A6 6 0 0 1 6 12V7h1z',
  piano: 'M3 4h18v16H3zm2 2v12h3v-5H7V6zm6 0v7h-1v5h4v-5h-1V6zm6 0v7h-1v5h3V6z',
  guitar: 'M20.500 2 22 3.500 16.900 8.600c1 1.600.9 3.100-.4 4-1 .7-1.600 1-1.600 2.400 0 3.600-3 7-6.900 7S2 18 2 14.500s3-5.400 6-5.500c1.400 0 1.900-.6 2.600-1.600 1-1.300 2.700-1.500 4.300-.5zM9 13a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  screen: 'M4 3h16v14H4zm2 2v10h12V5zM8 19h8v2H8z',
  close: 'm6.400 5 5.600 5.600L17.600 5 19 6.400 13.400 12l5.600 5.600-1.400 1.400-5.600-5.600L6.400 19 5 17.600l5.600-5.600L5 6.400z',
  flame: 'M13 2c1 4 6 6.500 6 12a7 7 0 0 1-14 0c0-3 1.500-5 3-6.500 0 2 .7 3 2 3.500C10 7.500 10.500 4.500 13 2z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
