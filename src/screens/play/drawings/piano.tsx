import type { ReactNode } from 'react';
import { Arrow, Beat, brass, FingerMark, green, Hand, hasBlack, honey, Keyboard, lagoon, Lens, light, Limb, line, paper, red, warm, wood } from './parts';

/** Touches voisines jouées par la même main. */
const lit = (color: string, ...keys: number[]) => Object.fromEntries(keys.map((key) => [key, color]));

/** Clavier vu de côté, l'élève à droite. La touche du premier plan est au repos ou enfoncée. */
const SideKeys = ({ down }: { down?: boolean }) => (
  <>
    <path d="M22 128h124v14H22z" fill={light} stroke={wood} strokeWidth="3" strokeLinejoin="round" />
    <path d="M30 104h106v20H30z" fill={paper} stroke={wood} strokeWidth="3" strokeLinejoin="round" />
    <path d="M30 90h34v14H30z" fill={wood} />
    {down && <path d="M30 108 136 117v13H30z" fill={brass} stroke={wood} strokeWidth="3" strokeLinejoin="round" />}
    <path d="M14 66h16v76H14z" fill={honey} stroke={wood} strokeWidth="3" strokeLinejoin="round" />
  </>
);

/** Main droite vue du côté du pouce ; `up` : le poignet est levé, les bouts des doigts quittent à peine la touche. */
function SideHand({ up, ghost }: { up?: boolean; ghost?: boolean }) {
  return (
    <g opacity={ghost ? 0.3 : undefined}>
      <Limb fill={warm} parts={up ? [['M124 52Q94 52 84 90', 13]] : [['M122 66Q84 44 77 90', 13]]} />
      <Limb
        parts={
          up
            ? [['M126 56Q104 60 98 90', 14], ['M126 56 166 40', 26], ['M166 40 200 59', 24]]
            : [['M122 70Q98 50 91 90', 14], ['M122 72 166 80', 26], ['M166 80 214 84', 24]]
        }
      />
      <Limb parts={up ? [['M152 56Q134 76 116 92', 14]] : [['M158 88Q138 100 110 102', 14]]} />
      {/* Efface le trait du pouce là où il rejoint la paume. */}
      <path d={up ? 'M153 52l-4 7' : 'M160 85l-7 4'} stroke={honey} strokeWidth="15" strokeLinecap="round" />
      <path d={up ? 'M210 50 230 61 216 85 196 74z' : 'M208 68h20v32h-20z'} fill={paper} stroke={wood} strokeWidth="4" strokeLinejoin="round" />
    </g>
  );
}

/** Clavier vu de face, à hauteur de touches : sept touches de 31 de large, en partant d'un do. */
const keyX = (i: number) => 26.5 + i * 31;
const FrontKeys = ({ lit }: { lit: Record<number, string> }) => (
  <>
    {[0, 1, 2, 3, 4, 5].filter(hasBlack).map((i) => <rect key={i} x={keyX(i) + 6} y="108" width="19" height="20" fill={wood} />)}
    {[0, 1, 2, 3, 4, 5, 6].map((i) => (
      <rect key={i} x={11 + i * 31} y="126" width="31" height="40" fill={lit[i] ?? paper} stroke={wood} strokeWidth="3" />
    ))}
  </>
);

/**
 * Main vue de face au moment du croisement : le majeur tient sa touche, le pouce est sous la paume comme sous un pont.
 * `thumb` : touche du pouce ; `from` : ce qui vient de bouger, en transparence à son point de départ.
 */
function Crossing({ thumb, left, from }: { thumb: number; left?: boolean; from: 'thumb' | 'middle' }) {
  const x = keyX(thumb);
  const side = left ? -1 : 1;
  return (
    <>
      <g transform={`translate(${x} 0) scale(${side} 1)`}>
        <g opacity=".3">
          <Limb parts={from === 'thumb' ? [['M-42 62Q-92 66-93 114', 15]] : [['M18 54Q58 60 62 114', 14]]} />
        </g>
        <Limb fill={warm} parts={[['M-4 54Q12 66 10 82', 14], ['M14 56Q38 62 36 78', 13]]} />
        <Limb
          parts={[
            ['M-46 52 14 50 18 58-44 62z', 22],
            ['M-50 54Q-68 72-62 107', 14],
            ['M-28 54Q-34 80-31 114', 14],
            ['M14 52 78 44', 26],
          ]}
        />
        <Limb parts={[['M-40 62Q-32 80-14 83 1 86 0 114', 15]]} />
        <path d="M-41 56l3 7" stroke={honey} strokeWidth="15" strokeLinecap="round" />
        <path d="M74 28l24-3 4 32-24 3z" fill={paper} stroke={wood} strokeWidth="4" strokeLinejoin="round" />
      </g>
      <FingerMark x={x - 31 * side} y={113} r={8} diamond={left}>3</FingerMark>
      <FingerMark x={x} y={113} r={8} diamond={left}>1</FingerMark>
    </>
  );
}

/** Accord de trois notes à la main gauche : touches enfoncées ensemble, comptées depuis la gauche. */
function Chord({ first, keys, fingers, middle, open }: {
  first?: number;
  keys: readonly [number, number, number];
  fingers: readonly (1 | 2 | 3 | 4 | 5)[];
  /** Touche au-dessus de laquelle se tient le majeur. */
  middle: number;
  /** Le pouce s'écarte d'une touche et la paume suit. */
  open?: number;
}) {
  const x = keys.map((key) => 30 + key * 30);
  return (
    <>
      <Keyboard y={26} height={86} first={first} lit={lit(lagoon, ...keys)} />
      <Hand x={30 + middle * 30} y={84} left open={open} reach={open ? { 1: [-88, 27] } : undefined} marks={Object.fromEntries(fingers.map((n) => [n, n]))} />
      <Arrow d={`M${x[0]} 6H${x[2]}${x.map((k) => `M${k} 6v14m-7-6 7 7 7-7`).join('')}`} />
    </>
  );
}

export const PIANO: Record<string, () => ReactNode> = {
  // Clavier : le do, à gauche du groupe de 2 touches noires, et le pouce dessus.
  'piano-pouce-do': () => (
    <>
      <Keyboard lit={lit(brass, 0)} />
      <path
        d="M20 104c0-13 23-13 24 0l3 22c4-5 9-9 15-11l-2-20c-1-12 17-14 19-2l3 18 3-26c2-12 20-10 19 2l-2 25 7-22c4-11 20-6 17 5l-7 26 10-14c7-9 20-1 15 9l-21 56H48c-18-10-27-38-28-68z"
        fill={honey}
        stroke={wood}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <FingerMark x={32} y={104}>1</FingerMark>
    </>
  ),
  'piano-trois-doigts': () => (
    <>
      <Keyboard y={6} lit={lit(brass, 0, 1, 2)} />
      <Hand x={90} y={74} marks={{ 1: 1, 2: 2, 3: 3 }} />
    </>
  ),
  // La touche du do reste en bas pendant deux temps ; les autres sont au repos.
  'piano-tenir-note': () => (
    <>
      <SideKeys down />
      <SideHand />
      <Arrow d="M160 104v24m-9-9 9 10 9-10" />
      <path d="M46 23h84" stroke={wood} strokeWidth="18" />
      <path d="M46 23h84" stroke={brass} strokeWidth="12" />
      <Beat x={46} y={23} n={1} />
      <Beat x={130} y={23} n={2} />
    </>
  ),
  // L'annulaire se lève seul ; la loupe montre les doigts de face.
  'piano-quatre-doigts': () => (
    <>
      <Keyboard y={6} lit={lit(brass, 0, 1, 2, 3)} />
      <Hand x={90} y={74} marks={{ 4: 4 }} />
      <Lens>
        <path d="M150 144h100v30H150z" fill={paper} stroke={wood} strokeWidth="3" />
        <path d="M186 144v24M207 144v24" stroke={wood} strokeWidth="2" />
        <Limb outline={3} parts={[['M176 135V70', 11], ['M196 135V70', 11]]} />
        <Limb outline={3} parts={[['M217 115V70', 11]]} />
      </Lens>
      <FingerMark x={217} y={114} r={7}>4</FingerMark>
      <Arrow d="M217 141v-10m-5 4 5-5 5 5" />
    </>
  ),
  // La loupe montre le petit doigt de côté : arrondi, posé sur sa pointe.
  'piano-cinq-doigts': () => (
    <>
      <Keyboard y={6} lit={lit(brass, 0, 1, 2, 3, 4)} />
      <Hand x={90} y={74} marks={{ 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 }} />
      <Lens>
        <path d="M150 145h100v30H150z" fill={brass} stroke={wood} strokeWidth="3" />
        <Limb parts={[['M244 124Q196 82 184 132', 14]]} />
      </Lens>
      <path d="m203 135 6 6 11-13" fill="none" stroke={green} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  'piano-poignet-respire': () => (
    <>
      <SideKeys />
      <SideHand ghost />
      <SideHand up />
      <Arrow d="M168 128V84m-10 11 10-12 10 12" />
    </>
  ),
  'piano-main-gauche': () => (
    <>
      <Keyboard y={6} lit={lit(lagoon, 0, 1, 2, 3, 4)} />
      <Hand x={90} y={74} left marks={{ 5: 5, 1: 1 }} />
    </>
  ),
  'piano-deplacer-main': () => (
    <>
      <Keyboard y={6} lit={lit(brass, 1, 2, 3, 4, 5)} />
      <Hand x={90} y={74} ghost />
      <Hand x={120} y={74} marks={{ 1: 1, 5: 5 }} />
      <Arrow d="M166 150h48m-12-11 13 11-13 11" />
    </>
  ),
  // À gauche en bas du clavier, à droite à partir du do central.
  'piano-deux-mains': () => (
    <>
      <Keyboard x={8} y={34} pitch={16} height={74} count={14} lit={{ ...lit(lagoon, 0, 1, 2, 3, 4), ...lit(brass, 7, 8, 9, 10, 11) }} />
      <Hand x={48} y={86} scale={0.533} left marks={{ 5: 5, 1: 1 }} />
      <Hand x={160} y={86} scale={0.533} marks={{ 1: 1, 5: 5 }} />
    </>
  ),
  // Trois flèches reliées : les trois touches partent ensemble.
  'piano-accord': () => (
    <Chord keys={[0, 2, 4]} fingers={[5, 3, 1]} middle={2} />
  ),
  // Do, mi, la : le pouce s'écarte d'une touche.
  'piano-accord-am': () => <Chord keys={[0, 2, 5]} fingers={[5, 3, 1]} middle={2} open={14} />,
  'piano-accord-dm': () => <Chord keys={[1, 3, 5]} fingers={[5, 3, 1]} middle={3} />,
  // Si, mi, sol, sur un clavier qui part du la.
  'piano-accord-em': () => <Chord first={5} keys={[1, 4, 6]} fingers={[5, 2, 1]} middle={3} open={14} />,
  // Main droite, en montant : le majeur tient le mi, le pouce passe dessous et arrive sur le fa.
  'piano-passage-pouce': () => (
    <>
      <FrontKeys lit={lit(brass, 2, 3)} />
      <Crossing thumb={3} from="thumb" />
      <Arrow d="M27 138Q72 166 117 142m-15-2 15 2-5 14" />
    </>
  ),
  // Main droite, en descendant : le pouce tient le fa, le majeur passe par-dessus et arrive sur le mi.
  'piano-passage-retour': () => (
    <>
      <FrontKeys lit={lit(brass, 2, 3)} />
      <Crossing thumb={3} from="middle" />
      <Arrow d="M182 24Q134-10 90 30m1-15-1 15 15-2" />
    </>
  ),
  // Main gauche, en montant : le pouce tient le sol, le majeur passe par-dessus et arrive sur le la.
  'piano-passage-main-gauche': () => (
    <>
      <FrontKeys lit={lit(lagoon, 4, 5)} />
      <Crossing thumb={4} from="middle" left />
      <Arrow d="M88 24Q136-10 180 30m-15-2 15 2-1-15" />
    </>
  ),
  // De sol à sol : le fa blanc reste éteint, l'annulaire va chercher la touche noire à sa droite.
  'piano-gamme-sol': () => (
    <>
      <Keyboard x={12} y={6} pitch={27} count={8} first={4} lit={lit('var(--color-brass-light)', 0, 1, 2, 3, 4, 5, 7)} litBlack={{ 6: brass }} />
      <Hand x={160.5} y={67} scale={0.9} reach={{ 4: [45, -9] }} marks={{ 4: 4 }} />
    </>
  ),
  // Le talon reste au sol, la pointe tape à chaque temps.
  'compter-pulsation': () => (
    <>
      {[1, 2, 3, 4].map((n) => <Beat key={n} x={n * 48} y={24} n={n} />)}
      <path d="M16 156h208" {...line} />
      <g opacity=".3"><Shoe /></g>
      <g transform="rotate(-17 58 152)"><Shoe /></g>
      <path d="M46 56h42l4 44H48z" fill={light} stroke={wood} strokeWidth="4" strokeLinejoin="round" />
      <Arrow d="M192 100v38m-10-11 10 12 10-12" />
    </>
  ),
};

function Shoe() {
  return (
    <>
      <path d="M48 146V96h38q8 16 32 20 38 5 44 30z" fill={red} stroke={wood} strokeWidth="4" strokeLinejoin="round" />
      <path d="M46 144h120v9H46z" fill={paper} stroke={wood} strokeWidth="3" strokeLinejoin="round" />
      <path d="m104 128 9-9M118 132l9-9" stroke={paper} strokeWidth="4" strokeLinecap="round" />
    </>
  );
}
