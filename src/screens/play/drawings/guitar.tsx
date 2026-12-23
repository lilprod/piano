import type { ReactNode } from 'react';
import { services } from '../../../app/services';
import type { ChordName } from '../../../contracts';
import { Arrow, brass, FingerMark, green, Hand, honey, Label, Lens, light, Limb, line, paper, red, warm, wood } from './parts';

const board = 'var(--color-fretboard)';
const fretWire = 'var(--color-fret)';
const wire = 'var(--color-string)';

/** Schéma d'accord : manche debout, corde 6 à gauche ; à côté, la main dit quel doigt porte quel numéro. */
function Chord({ name }: { name: ChordName }) {
  const shape = services.content.chordShape(name);
  if (!shape) return null;
  const x = (i: number) => 34 + i * 19;
  const y = (fret: number) => 30 + fret * 33;
  const used = new Set(shape.fingers);
  const marks = Object.fromEntries(([1, 2, 3, 4] as const).filter((n) => used.has(n)).map((n) => [n + 1, n]));
  return (
    <>
      <path d={`M23 30h117v${33 * 4 + 4}H23z`} fill={board} stroke={wood} strokeWidth="3" />
      <path d={[1, 2, 3, 4].map((n) => `M24 ${y(n)}h115`).join('')} stroke={fretWire} strokeWidth="3" />
      <path d="M24 30h115" stroke={wood} strokeWidth="8" strokeLinecap="round" />
      {shape.frets.map((fret, i) => (
        <g key={i}>
          <path d={`M${x(i)} 33v133`} stroke={wire} strokeWidth={4 - i * 0.5} opacity={fret === null ? 0.35 : 1} />
          {fret === null && <path d={`m${x(i) - 5} 9 10 10m0-10-10 10`} stroke={red} strokeWidth="4" strokeLinecap="round" />}
          {fret === 0 && <circle cx={x(i)} cy="14" r="5" fill="none" stroke={wood} strokeWidth="3" />}
        </g>
      ))}
      {[1, 2, 3, 4].map((n) => <Label key={n} x={12} y={y(n) - 16} size={13}>{n}</Label>)}
      {/* Le doigt se pose juste derrière la barrette, pas au milieu de la case. */}
      {shape.frets.map((fret, i) => !!fret && (
        <g key={i}>
          <circle cx={x(i)} cy={y(fret) - 13} r="11.500" fill={paper} />
          <FingerMark x={x(i)} y={y(fret) - 13} r={9.5}>{shape.fingers[i]}</FingerMark>
        </g>
      ))}
      <Hand x={192} y={58} scale={0.62} left round marks={marks} />
    </>
  );
}

/** Caisse vue de face, corde 6 en haut ; le manche part à droite. */
const Body = () => (
  <>
    <path d="M8 58Q56 38 100 49 158 34 169 62V138Q158 166 100 151 56 162 8 142z" fill={honey} stroke={wood} strokeWidth="4" strokeLinejoin="round" />
    <circle cx="122" cy="100" r="33" fill={wood} stroke={brass} strokeWidth="4" />
    <path d="M154 74h80v52h-80z" fill={board} stroke={wood} strokeWidth="3" />
    <path d="M176 75v50M200 75v50M222 75v50" stroke={fretWire} strokeWidth="3" />
    <path d="M22 72h10v56H22z" fill={light} stroke={wood} strokeWidth="3" />
    {[6, 5, 4, 3, 2, 1].map((string) => (
      <path key={string} d={`M27 ${128 - string * 8}h207`} stroke={wire} strokeWidth={1 + string * 0.4} />
    ))}
  </>
);

/** Main droite de face, repliée sur le médiator. `turn` : 0 vers le sol, négatif vers le manche. Le poignet ne bouge pas. */
const Strum = ({ turn, ghost }: { turn: number; ghost?: boolean }) => (
  <g transform={`translate(92 40) rotate(${turn}) scale(1.12)`} opacity={ghost ? 0.3 : undefined}>
    <path d="m13 62 18-3-6 23z" fill={brass} stroke={wood} strokeWidth="3" strokeLinejoin="round" />
    <Limb parts={[['M-10 38-7 56', 12], ['M2 40 5 60', 12], ['M12 38 19 60', 12], ['M0 6 1 34', 28]]} />
    <Limb parts={[['M10 16Q30 34 24 58', 12]]} />
    <path d="M8 14l6 7" stroke={honey} strokeWidth="13" strokeLinecap="round" />
    <path d="M-4 47l3 12M8 47l4 12" stroke={wood} strokeWidth="3" strokeLinecap="round" />
  </g>
);

/** Avant-bras immobile, posé sur le bord de la caisse. */
const Forearm = () => (
  <>
    <Limb parts={[['M52 22 92 42', 24]]} />
    <path d="M-4-18 52 6 38 36-4 18z" fill={paper} stroke={wood} strokeWidth="4" strokeLinejoin="round" />
  </>
);

const chord = (name: ChordName) => () => <Chord name={name} />;

export const GUITAR: Record<string, () => ReactNode> = {
  // Élève assis, guitare sur la cuisse, manche un peu relevé.
  'guitar-tenue': () => (
    <>
      <path d="M62 40v88h60v34M62 92H40v70" {...line} />
      <circle cx="92" cy="28" r="17" fill={paper} stroke={wood} strokeWidth="4" />
      <path d="M90 46 86 118l52 4 4 38" {...line} strokeWidth={8} />
      <g transform="rotate(-18 115 105)">
        <ellipse cx="102" cy="100" rx="30" ry="24" fill={brass} stroke={wood} strokeWidth="3" />
        <circle cx="108" cy="100" r="8" fill={wood} />
        <path d="M130 95h70v10h-70zM200 91h20v18h-20z" fill={light} stroke={wood} strokeWidth="2" />
      </g>
      <Arrow d="M214 100V60m-9 10 9-12 9 12" />
    </>
  ),
  // Mécanique que l'on tourne, aiguille au milieu de l'accordeur.
  'guitar-accordage': () => (
    <>
      <path d="M40 104h130v24H40z" fill={light} stroke={wood} strokeWidth="3" />
      <path d="M170 96h50v40h-50z" fill={brass} stroke={wood} strokeWidth="3" />
      <path d="M40 116h168" stroke={wire} strokeWidth="3" />
      <circle cx="208" cy="150" r="11" fill={brass} stroke={wood} strokeWidth="3" />
      <path d="M208 136v-20" {...line} />
      <Arrow d="M186 148a22 14 0 0 0 18 14m0 0-10 4m10-4-6-9" />
      <path d="M55 72a60 58 0 0 1 120 0z" fill={paper} stroke={wood} strokeWidth="3" />
      <path d="M115 70V24" stroke={green} strokeWidth="5" strokeLinecap="round" />
      <path d="m185 30 9 9 16-18" fill="none" stroke={green} strokeWidth="5" />
    </>
  ),
  // La corde 1, la plus fine, en bas ; le pouce la pousse vers le bas.
  'guitar-gratter-corde-1': () => (
    <>
      <rect x="10" y="20" width="220" height="100" rx="8" fill={light} />
      {[6, 5, 4, 3, 2, 1].map((string) => (
        <path
          key={string}
          d={`M10 ${128 - string * 16}h220`}
          stroke={string === 1 ? brass : wire}
          strokeWidth={string === 1 ? 4 : 1 + string * 0.5}
        />
      ))}
      <Label x={219} y={136} size={18}>1</Label>
      <path d="M90 62c-2-12 16-16 20-4l12 40c3 10-2 16-9 17s-13-3-15-12z" fill={paper} stroke={wood} strokeWidth="4" />
      <Arrow d="M148 96v58m-11-12 11 14 11-14" />
    </>
  ),
  // Manche vu par l'élève, d'au-dessus : l'index écrase la corde juste avant la barrette, le pouce pousse derrière.
  'guitar-appuyer-case': () => (
    <>
      <g transform="translate(0 12)">
        <Limb fill={warm} parts={[['M206 104V62Q204 38 216 46L218 56', 14], ['M178 104V52Q178 28 190 36L193 52', 14]]} />
        <Limb parts={[['M148 104 200 104 178 140 158 140z', 26], ['M162 140 158 180', 34], ['M126 96V46Q128 24 140 34L143 60', 15]]} />
        <path d="M-4 96 24 84h220v24H24L-4 124z" fill={light} stroke={wood} strokeWidth="4" strokeLinejoin="round" />
        <path d="M24 82h220v9H24z" fill={board} stroke={wood} strokeWidth="2" />
        {[62, 110, 158, 206].map((x) => <rect key={x} x={x - 3} y="75" width="6" height="9" rx="2" fill={x === 158 ? brass : fretWire} stroke={wood} strokeWidth="2" />)}
        <path d="M20 70h8v16h-8z" fill={paper} stroke={wood} strokeWidth="2" />
        <path d="M-4 84 24 70 143 80 158 74 244 70" fill="none" stroke={wood} strokeWidth="2.500" strokeLinejoin="round" />
        {/* Le bout du doigt passe devant la corde qu'il écrase. */}
        <Limb parts={[['M140 34 143 69', 15]]} />
        <path d="M131 35Q135 31 140 35L141 44" fill="none" stroke={honey} strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
        <Limb parts={[['M150 162Q138 138 146 122', 17]]} />
      </g>
      <Arrow d="M141 5v18m-9-8 9 9 9-9" />
      <Arrow d="M118 162v-28m-10 10 10-11 10 11" />
      <Lens cx={48} cy={40} r={34}>
        <path d="M8 0h80v80H8z" fill={board} />
        <path d="M26 5v70M66 5v70" stroke={fretWire} strokeWidth="5" />
        <path d="M8 24h80M8 40h80M8 56h80" stroke={wire} strokeWidth="2" />
        <circle cx="54" cy="40" r="8" fill={red} stroke={paper} strokeWidth="2" />
      </Lens>
    </>
  ),
  // La guitare est posée, la main pend et se secoue.
  'guitar-pause-doigts': () => (
    <>
      <path d="M10 160h220" {...line} />
      <g transform="translate(-24 26) rotate(-10 80 80) scale(.6)">
        <path d="M154 22h12v110h-12z" fill={light} stroke={wood} strokeWidth="5" />
        <path d="M148-14h24l-4 36h-16z" fill={warm} stroke={wood} strokeWidth="5" strokeLinejoin="round" />
        <path d="M160 116c26-2 30 14 30 26s2 16 12 26c24 26 12 58-42 58s-66-32-42-58c10-10 12-14 12-26s4-28 30-26z" fill={honey} stroke={wood} strokeWidth="6" />
        <circle cx="160" cy="166" r="15" fill={wood} stroke={brass} strokeWidth="5" />
      </g>
      {[-15, 15].map((turn) => (
        <g key={turn} transform={`rotate(${turn} 166 22)`}><Hand x={166} y={102} turn={180} scale={0.75} left ghost /></g>
      ))}
      <Hand x={166} y={102} turn={180} scale={0.75} left />
      <Arrow d="M124 122q42 26 84 0m-14-2 15 1-4 15M138 120l-15 1 4 15" />
    </>
  ),
  'guitar-accord-em': chord('Em'),
  'guitar-accord-am': chord('Am'),
  'guitar-accord-c': chord('C'),
  'guitar-accord-g': chord('G'),
  'guitar-accord-d': chord('D'),
  // Le bras ne bouge pas : c'est le poignet qui fait tomber la main.
  'guitar-rythmique-bas': () => (
    <>
      <Body />
      <Strum turn={-72} ghost />
      <Forearm />
      <Strum turn={-4} />
      <Arrow d="M190 62Q184 118 140 142m4-15-6 16 17 1" />
    </>
  ),
  // Un seul mouvement continu, en bas puis en haut.
  'guitar-aller-retour': () => (
    <>
      <Body />
      <Strum turn={-72} ghost />
      <Strum turn={-4} ghost />
      <Forearm />
      <Strum turn={-34} />
      <Arrow d="M186 56v84m-11-13 11 14 11-14" />
      <Arrow d="M218 144V60m-11 13 11-14 11 14" />
    </>
  ),
};
