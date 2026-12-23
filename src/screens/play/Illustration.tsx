import type { ReactNode } from 'react';
import { fr } from '../../i18n/fr';
import { Mascot } from '../../ui';

const wood = 'var(--color-wood)';
const light = 'var(--color-wood-light)';
const brass = 'var(--color-brass)';
const paper = 'var(--color-surface)';
const red = 'var(--color-curtain)';
const line = { fill: 'none', stroke: wood, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Flèche rouge : le mouvement à faire. */
const Arrow = ({ d }: { d: string }) => (
  <path d={d} fill="none" stroke={red} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
);

const DRAWINGS: Record<string, () => ReactNode> = {
  // Clavier : le do, à gauche du groupe de 2 touches noires, et le pouce dessus.
  'piano-pouce-do': () => (
    <>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={15 + i * 30} y="20" width="30" height="100" fill={i === 0 ? brass : paper} stroke={wood} strokeWidth="2" />
      ))}
      {[0, 1, 3, 4, 5].map((i) => (
        <rect key={i} x={35 + i * 30} y="20" width="19" height="60" fill={wood} />
      ))}
      <path
        d="M20 104c0-13 23-13 24 0l3 22c4-5 9-9 15-11l-2-20c-1-12 17-14 19-2l3 18 3-26c2-12 20-10 19 2l-2 25 7-22c4-11 20-6 17 5l-7 26 10-14c7-9 20-1 15 9l-21 56H48c-18-10-27-38-28-68z"
        fill="var(--color-wood-honey)"
        stroke={wood}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="104" r="9" fill={red} />
      <text x="32" y="109" textAnchor="middle" fill="var(--color-on-curtain)" fontSize="13" fontWeight="bold">1</text>
    </>
  ),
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
      <path d="M40 116h168" stroke="var(--color-string)" strokeWidth="3" />
      <circle cx="208" cy="150" r="11" fill={brass} stroke={wood} strokeWidth="3" />
      <path d="M208 136v-20" {...line} />
      <Arrow d="M186 148a22 14 0 0 0 18 14m0 0-10 4m10-4-6-9" />
      <path d="M55 72a60 58 0 0 1 120 0z" fill={paper} stroke={wood} strokeWidth="3" />
      <path d="M115 70V24" stroke="var(--color-success)" strokeWidth="5" strokeLinecap="round" />
      <path d="m185 30 9 9 16-18" fill="none" stroke="var(--color-success)" strokeWidth="5" />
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
          stroke={string === 1 ? brass : 'var(--color-string)'}
          strokeWidth={string === 1 ? 4 : 1 + string * 0.5}
        />
      ))}
      <text x="225" y="142" textAnchor="end" fill={wood} fontSize="18" fontWeight="bold">1</text>
      <path d="M90 62c-2-12 16-16 20-4l12 40c3 10-2 16-9 17s-13-3-15-12z" fill={paper} stroke={wood} strokeWidth="4" />
      <Arrow d="M148 96v58m-11-12 11 14 11-14" />
    </>
  ),
};

/** Dessin d'un geste ; un identifiant inconnu donne la mascotte, sans casser la page. */
export function Illustration({ id }: { id: string }) {
  const Drawing = Object.hasOwn(DRAWINGS, id) ? DRAWINGS[id] : undefined;
  if (!Drawing) {
    return (
      <div className="illustration">
        <Mascot mood="cheer" />
      </div>
    );
  }
  return (
    <svg className="illustration" viewBox="0 0 240 170" role="img" aria-label={fr.gesture.illustration}>
      <Drawing />
    </svg>
  );
}
