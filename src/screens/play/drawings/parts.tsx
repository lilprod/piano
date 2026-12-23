/** Pièces communes aux dessins de gestes : clavier, main, repères. Repère de 240 × 170. */
import { createContext, useContext, useId, type ReactNode } from 'react';

export const wood = 'var(--color-wood)';
export const light = 'var(--color-wood-light)';
export const warm = 'var(--color-wood-warm)';
export const honey = 'var(--color-wood-honey)';
export const brass = 'var(--color-brass)';
export const paper = 'var(--color-surface)';
export const red = 'var(--color-curtain)';
export const green = 'var(--color-success)';
export const lagoon = 'var(--color-hand-left)';
export const line = { fill: 'none', stroke: wood, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Vrai quand le dessin est retourné pour un gaucher : les chiffres se remettent à l'endroit. */
export const Mirrored = createContext(false);

/** Flèche rouge : le mouvement à faire. */
export const Arrow = ({ d }: { d: string }) => (
  <path d={d} fill="none" stroke={red} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
);

interface LabelProps {
  x: number;
  y: number;
  size: number;
  color?: string;
  display?: boolean;
  children: ReactNode;
}

/** Chiffre centré sur (x, y). */
export function Label({ x, y, size, color = wood, display, children }: LabelProps) {
  const flip = useContext(Mirrored) ? -1 : 1;
  return (
    <text
      transform={`translate(${x} ${y + size * 0.36}) scale(${flip} 1)`}
      textAnchor="middle"
      fill={color}
      fontSize={size}
      fontWeight={display ? undefined : 'bold'}
      fontFamily={display ? 'var(--font-display)' : undefined}
    >
      {children}
    </text>
  );
}

/** Numéro de doigt : rond à droite, losange à gauche, comme pendant le jeu. */
export function FingerMark({ x, y, r = 9, diamond, children }: { x: number; y: number; r?: number; diamond?: boolean; children: ReactNode }) {
  const d = r * 1.4;
  return (
    <>
      {diamond ? <path d={`M${x} ${y - d}l${d} ${d}-${d} ${d}-${d}-${d}z`} fill={red} /> : <circle cx={x} cy={y} r={r} fill={red} />}
      <Label x={x} y={y} size={r * 1.45} color="var(--color-on-curtain)">{children}</Label>
    </>
  );
}

/** Temps comptés à voix haute : carré pour le premier, ronds ensuite, comme le métronome du jeu. */
export const Beat = ({ x, y, r = 17, n }: { x: number; y: number; r?: number; n: number }) => (
  <>
    <rect x={x - r} y={y - r} width={r * 2} height={r * 2} rx={n === 1 ? 4 : r} fill={brass} stroke={wood} strokeWidth="3" />
    <Label x={x} y={y} size={r * 1.25} display>{n}</Label>
  </>
);

interface KeyboardProps {
  x?: number;
  y?: number;
  pitch?: number;
  height?: number;
  count?: number;
  /** Première touche blanche : 0 pour do, 4 pour sol, 5 pour la. */
  first?: number;
  lit: Record<number, string>;
  /** Touches noires en couleur, désignées par la touche blanche à leur gauche. */
  litBlack?: Record<number, string>;
}

/** Touche noire à droite de la touche blanche `i`, sauf après mi et si. */
export const hasBlack = (i: number) => ![2, 6].includes(i % 7);

/** Clavier vu de dessus ; `lit` colore des touches blanches, comptées depuis la gauche. */
export function Keyboard({ x = 15, y = 20, pitch = 30, height = 100, count = 7, first = 0, lit, litBlack = {} }: KeyboardProps) {
  const keys = Array.from({ length: count }, (_, i) => i);
  return (
    <>
      {keys.map((i) => (
        <rect key={i} x={x + i * pitch} y={y} width={pitch} height={height} fill={lit[i] ?? paper} stroke={wood} strokeWidth="2" />
      ))}
      {keys.filter((i) => i < count - 1 && hasBlack(i + first)).map((i) => (
        <rect key={i} x={x + pitch * (i + 0.68)} y={y} width={pitch * 0.64} height={height * 0.6} fill={litBlack[i] ?? wood} stroke={litBlack[i] && wood} strokeWidth="3" />
      ))}
    </>
  );
}

/** Membre au même trait que le reste : le contour d'abord, la peau ensuite, donc sans couture. Un tracé fermé (z) est plein. */
export function Limb({ parts, fill = honey, outline = 4 }: { parts: (readonly [d: string, width: number])[]; fill?: string; outline?: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {parts.map(([d, width]) => <path key={d} d={d} fill={d.endsWith('z') ? wood : undefined} stroke={wood} strokeWidth={width + outline * 2} />)}
      {parts.map(([d, width]) => <path key={d} d={d} fill={d.endsWith('z') ? fill : undefined} stroke={fill} strokeWidth={width} />)}
    </g>
  );
}

interface LensProps {
  cx?: number;
  cy?: number;
  r?: number;
  children: ReactNode;
}

/** Détail grossi, comme à la loupe. */
export function Lens({ cx = 196, cy = 124, r = 40, children }: LensProps) {
  const id = useId();
  return (
    <>
      <clipPath id={id}><circle cx={cx} cy={cy} r={r} /></clipPath>
      <circle cx={cx} cy={cy} r={r} fill="var(--color-warning-bg)" />
      <g clipPath={`url(#${id})`}>{children}</g>
      <circle cx={cx} cy={cy} r={r} {...line} />
    </>
  );
}

/** Bouts des doigts de la main droite, du pouce au petit doigt, par rapport au majeur. */
const TIPS = [[-59, 25], [-30, 7], [0, 0], [30, 5], [59, 18]] as const;
/** Naissance de chaque doigt, puis point qui lui donne son arrondi. */
const BASES = [[-12, 72, -50, 62], [-20, 50, -28, 32], [-3, 46, 0, 26], [14, 48, 27, 32], [27, 58, 50, 44]] as const;

interface HandProps {
  /** Bout du majeur. */
  x: number;
  y: number;
  scale?: number;
  turn?: number;
  left?: boolean;
  /** Position de départ ou d'arrivée, en transparence. */
  ghost?: boolean;
  /** Ce qui est écrit sur chaque doigt, de 1 (pouce) à 5 (petit doigt). */
  marks?: Partial<Record<1 | 2 | 3 | 4 | 5, number>>;
  /** Doigts posés ailleurs que sur leur touche habituelle, par rapport au majeur. */
  reach?: Partial<Record<1 | 2 | 3 | 4 | 5, readonly [x: number, y: number]>>;
  /** Décalage de la paume vers le pouce, quand la main s'ouvre. */
  open?: number;
  /** Repères ronds même à gauche : à la guitare, une seule main appuie. */
  round?: boolean;
}

/** Main vue de dessus, un doigt par touche de 30 de large. */
export function Hand({ x, y, scale = 1, turn = 0, left, ghost, marks = {}, reach = {}, open = 0, round }: HandProps) {
  const tips = TIPS.map((tip, i) => reach[(i + 1) as 1] ?? tip);
  const fingers = BASES.map(([bx, by, cx, cy], i) => {
    const [tx, ty] = tips[i]!;
    return `M${bx - open} ${by}Q${cx + (tx - TIPS[i]![0] - open) / 2} ${cy + (ty - TIPS[i]![1]) / 2} ${tx} ${ty}`;
  });
  const side = left ? -1 : 1;
  const outline = Math.min(4, 3 / scale);
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${scale})`} opacity={ghost ? 0.3 : undefined}>
      <g transform={`scale(${side} 1)`}>
        <Limb outline={outline} parts={[...fingers.map((d, i) => [d, i ? 16 : 18] as const), [`M${-17 - open} 54l15-6 16 2 11 10-9 16h-28z`, 22]]} />
        <g transform={`translate(${-open} 0)`}>
          <path d="M-24 50q5-5 10-1M-6 46q5-5 10 0M12 49q5-4 9 1" fill="none" stroke={wood} strokeWidth={outline * 0.6} strokeLinecap="round" />
          <path d="M-26 80h54v18h-54z" fill={paper} stroke={wood} strokeWidth={outline} strokeLinejoin="round" />
        </g>
        {!ghost && tips.map(([tx, ty], i) => marks[(i + 1) as 1] === undefined && (
          <ellipse key={tx} cx={tx} cy={ty} rx="4.500" ry="5.500" fill={paper} />
        ))}
      </g>
      {!ghost && tips.map(([tx, ty], i) => {
        const mark = marks[(i + 1) as 1];
        return mark !== undefined && <FingerMark key={tx} x={tx * side} y={ty} r={scale < 0.8 ? 12 : 9} diamond={left && !round}>{mark}</FingerMark>;
      })}
    </g>
  );
}
