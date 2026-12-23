/** Couleurs et police lues dans les variables CSS de src/ui/tokens.css, avec valeurs de repli. */
const TOKENS = {
  stageBg: ['--color-stage-bg', '#1f1511'],
  stageLane: ['--color-stage-lane', '#2d1f18'],
  stageLine: ['--color-stage-line', '#6b5243'],
  stageText: ['--color-stage-text', '#fbf1dc'],
  stageTextMuted: ['--color-stage-text-muted', '#c9b596'],
  hitLine: ['--color-hit-line', '#e0ab47'],
  handRight: ['--color-hand-right', '#f2b441'],
  handLeft: ['--color-hand-left', '#63c3d1'],
  onHand: ['--color-on-hand', '#1f1511'],
  judgePerfect: ['--color-judge-perfect', '#8fe08a'],
  judgeGood: ['--color-judge-good', '#c3e27a'],
  judgeOk: ['--color-judge-ok', '#f2c14e'],
  judgeMiss: ['--color-judge-miss', '#f08a78'],
  keyWhite: ['--color-key-white', '#fffaf0'],
  keyWhiteEdge: ['--color-key-white-edge', '#8a6f55'],
  keyBlack: ['--color-key-black', '#241813'],
  keyPressed: ['--color-key-pressed', '#e0ab47'],
  keyTarget: ['--color-key-target', '#63c3d1'],
  keyLabel: ['--color-key-label', '#2b1d16'],
  keyLabelOnBlack: ['--color-key-label-on-black', '#fbf1dc'],
  fretboard: ['--color-fretboard', '#5a3a26'],
  fret: ['--color-fret', '#cbb894'],
  string: ['--color-string', '#e8ddc4'],
  inlay: ['--color-inlay', '#f7eedd'],
  paper: ['--color-surface', '#fffaf0'],
  ink: ['--color-text', '#2b1d16'],
  inkMuted: ['--color-text-muted', '#644d3d'],
  inkSuccess: ['--color-success', '#2d6a3e'],
  inkDanger: ['--color-danger', '#9b2c2c'],
  font: ['--font-body', 'system-ui, sans-serif'],
} as const;

export type Theme = Record<keyof typeof TOKENS, string>;

/** Noms des variables CSS lues par le rendu. */
export const TOKEN_NAMES: string[] = Object.values(TOKENS).map(([name]) => name);

export function readTheme(element?: Element): Theme {
  const target = element?.ownerDocument?.documentElement ?? element;
  const style = target && typeof getComputedStyle === 'function' ? getComputedStyle(target) : undefined;
  return Object.fromEntries(
    Object.entries(TOKENS).map(([key, [name, fallback]]) => [
      key,
      style?.getPropertyValue(name).trim() || fallback,
    ]),
  ) as Theme;
}
