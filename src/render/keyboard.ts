/** Géométrie du clavier : étendue affichée, position des touches, toucher. */

const WHITE_STEPS = [0, 2, 4, 5, 7, 9, 11];
/** Largeur de touche visée : au-dessus des 44 px d'une cible tactile. */
const COMFORT_KEY = 48;
const MIN_KEYS = 8;
const MAX_KEYS = 22;

export interface Key {
  midi: number;
  black: boolean;
  x: number;
  width: number;
}

export interface KeyboardLayout {
  keys: ReadonlyMap<number, Key>;
  white: Key[];
  black: Key[];
  top: number;
  height: number;
  blackHeight: number;
}

export const isBlack = (midi: number) => !WHITE_STEPS.includes(((midi % 12) + 12) % 12);

/** Numéro d'une touche blanche : do de l'octave MIDI 0 = 0, puis une par touche. */
function whiteIndex(midi: number): number {
  return Math.floor(midi / 12) * 7 + WHITE_STEPS.indexOf(midi % 12);
}

function whiteMidi(index: number): number {
  return Math.floor(index / 7) * 12 + WHITE_STEPS[index % 7];
}

/** Extrémités d'un piano à 88 touches : la0 et do8. */
const PIANO_LOW = 21;
const PIANO_HIGH = 108;

/**
 * Indices des premières et dernières touches blanches à afficher. `lowMidi` impose la plus grave
 * (sans changer le nombre de touches), dans les limites d'un piano.
 */
export function keyRange(midis: readonly number[], width: number, lowMidi: number | null = null): [number, number] {
  const range = autoRange(midis, width);
  if (lowMidi === null) return range;
  const count = range[1] - range[0] + 1;
  const midi = Math.min(PIANO_HIGH, Math.max(PIANO_LOW, Math.round(lowMidi)));
  const wanted = whiteIndex(isBlack(midi) ? midi - 1 : midi);
  const low = Math.max(whiteIndex(PIANO_LOW), Math.min(whiteIndex(PIANO_HIGH) - count + 1, wanted));
  return [low, low + count - 1];
}

function autoRange(midis: readonly number[], width: number): [number, number] {
  const wanted = Math.min(MAX_KEYS, Math.max(MIN_KEYS, Math.floor(width / COMFORT_KEY)));
  if (midis.length === 0) {
    // Jeu libre : depuis le do central, ou une octave plus bas quand la place le permet.
    const first = whiteIndex(wanted >= 15 ? 48 : 60);
    return [first, first + wanted - 1];
  }
  let min = Infinity;
  let max = -Infinity;
  for (const midi of midis) {
    min = Math.min(min, midi);
    max = Math.max(max, midi);
  }
  let low = whiteIndex(isBlack(min) ? min - 1 : min);
  let high = whiteIndex(isBlack(max) ? max + 1 : max);
  // Compléter jusqu'aux do voisins, puis élargir des deux côtés.
  for (let up = true; high - low + 1 < wanted; ) {
    if (low % 7 !== 0) low -= 1;
    else if (high % 7 !== 0) high += 1;
    else {
      if (up) high += 1;
      else low -= 1;
      up = !up;
    }
  }
  return [low, high];
}

export function layoutKeyboard(range: [number, number], width: number, top: number, height: number): KeyboardLayout {
  const [low, high] = range;
  const step = width / (high - low + 1);
  const white: Key[] = [];
  const black: Key[] = [];
  for (let index = low; index <= high; index += 1) {
    const midi = whiteMidi(index);
    const x = (index - low) * step;
    white.push({ midi, black: false, x, width: step });
    if (index < high && isBlack(midi + 1)) {
      black.push({ midi: midi + 1, black: true, x: x + step * 0.69, width: step * 0.62 });
    }
  }
  const keys = new Map([...white, ...black].map((key) => [key.midi, key]));
  return { keys, white, black, top, height, blackHeight: height * 0.62 };
}

export function keyAt(layout: KeyboardLayout, x: number, y: number): number | null {
  if (y < layout.top || y >= layout.top + layout.height) return null;
  if (y < layout.top + layout.blackHeight) {
    const black = layout.black.find((key) => x >= key.x && x < key.x + key.width);
    if (black) return black.midi;
  }
  return layout.white.find((key) => x >= key.x && x < key.x + key.width)?.midi ?? null;
}
