/** Accessoires de scène. Décoratifs : le texte à côté dit la même chose. */
import type { ReactNode } from 'react';

const ink = { stroke: 'var(--color-wood)', strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const honey = 'var(--color-wood-honey)';
const warm = 'var(--color-wood-warm)';
const dark = 'var(--color-wood-light)';
const brass = 'var(--color-brass)';
const paper = 'var(--color-surface)';
const ivory = 'var(--color-key-white)';
const ebony = 'var(--color-key-black)';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Touches noires après do, ré, fa, sol et la. */
const hasBlack = (i: number) => ![2, 6].includes(i % 7);

function Keys({ x, y, width, height, count }: { x: number; y: number; width: number; height: number; count: number }) {
  const step = width / count;
  return (
    <>
      <rect x={x} y={y} width={width} height={height} fill={ivory} {...ink} strokeWidth={3} />
      <path d={range(count - 1).map((i) => `M${x + (i + 1) * step} ${y}v${height}`).join('')} stroke="var(--color-key-white-edge)" strokeWidth="2" />
      {range(count - 1).filter(hasBlack).map((i) => (
        <rect key={i} x={x + (i + 0.69) * step} y={y} width={step * 0.62} height={height * 0.6} fill={ebony} />
      ))}
    </>
  );
}

const DRAWINGS: Record<string, () => ReactNode> = {
  piano: () => (
    <>
      <path d="M40 62h240v176H40z" fill={warm} {...ink} />
      <path d="M28 46h264v18H28z" fill={honey} {...ink} />
      <path d="M58 78h58v56H58zM204 78h58v56h-58z" fill={dark} {...ink} strokeWidth={3} />
      <path d="M118 84q21-9 42 2 21-11 42-2v48q-21-9-42 2-21-11-42-2z" fill={paper} {...ink} strokeWidth={3} />
      <path d="M160 86v48M127 97q12-4 25 0M127 107q12-4 25 0M127 117q12-4 25 0M168 97q12-4 25 0M168 107q12-4 25 0M168 117q12-4 25 0" fill="none" stroke="var(--color-border)" strokeWidth="2" />
      <path d="M20 140h280v14H20z" fill={honey} {...ink} />
      <Keys x={30} y={154} width={260} height={32} count={14} />
      <path d="M20 184h280v12H20z" fill={honey} {...ink} />
      <path d="M26 196h22v56H26zM272 196h22v56h-22z" fill={honey} {...ink} />
      <path d="M146 238v-10M160 238v-10M174 238v-10" stroke={brass} strokeWidth="7" strokeLinecap="round" />
      <path d="M40 236h240v12H40z" fill={dark} {...ink} />
      <path d="M62 46V30M52 30h20" {...ink} stroke={brass} strokeWidth={5} />
      <path d="M57 28V12h10v16z" fill={paper} {...ink} strokeWidth={3} />
      <path d="M62 11q-6-6 0-13 6 7 0 13z" fill={brass} />
    </>
  ),
  guitar: () => (
    <g transform="rotate(14 160 130)">
      <path d="M160 116c26-2 30 14 30 26s2 16 12 26c24 26 12 78-42 78s-66-52-42-78c10-10 12-14 12-26s4-28 30-26z" fill={honey} {...ink} />
      <path d="M160 126c18-1 20 8 20 18 0 14 5 20 13 29 18 20 9 63-33 63z" fill={warm} opacity=".55" />
      <circle cx="160" cy="172" r="19" fill="var(--color-wood)" stroke={brass} strokeWidth="4" />
      <path d="M150 22h20v136h-20z" fill={dark} {...ink} strokeWidth={3} />
      <path d="M150 42h20M150 60h20M150 77h20M150 93h20M150 108h20M150 122h20M150 135h20" stroke="var(--color-fret)" strokeWidth="2" />
      <path d="M144-20h32l-5 42h-22z" fill={warm} {...ink} />
      <path d="M142-12h-10M143-1h-10M145 10h-10M178-12h10M177-1h10M175 10h10" stroke={brass} strokeWidth="6" strokeLinecap="round" />
      <path d="M140 214h40v10h-40z" fill={dark} {...ink} strokeWidth={3} />
      <path d="M154 12v204M158 12v204M162 12v204M166 12v204" stroke="var(--color-string)" strokeWidth="1.500" />
    </g>
  ),
  screen: () => (
    <>
      <path d="M70 58h180q8 0 8 8v118H62V66q0-8 8-8z" fill={dark} {...ink} />
      <path d="M76 72h168v98H76z" fill="var(--color-stage-bg)" />
      <Keys x={76} y={128} width={168} height={42} count={8} />
      <path d="M104 78h14v24h-14zM146 92h14v28h-14zM188 76h14v34h-14z" fill={brass} />
      <path d="M40 184h240l-14 22q-3 4-8 4H62q-5 0-8-4z" fill={honey} {...ink} />
      <path d="M138 184h44l-5 9h-34z" fill={warm} />
    </>
  ),
  cable: () => (
    <>
      <path d="M36 110h248v14H36z" fill={honey} {...ink} />
      <Keys x={44} y={124} width={232} height={58} count={11} />
      <path d="M36 180h248v16H36z" fill={honey} {...ink} />
      <path d="M36 110h248l-8-26H44z" fill={dark} {...ink} />
      <path d="M62 97h28M230 97h28" stroke={brass} strokeWidth="6" strokeLinecap="round" />
      <path d="M160 84V66q0-28 28-28t28 28-26 22" fill="none" stroke="var(--color-wood)" strokeWidth="13" strokeLinecap="round" />
      <path d="M160 84V66q0-28 28-28t28 28-26 22" fill="none" stroke="var(--color-hand-left)" strokeWidth="7" strokeLinecap="round" />
      <path d="M150 74h20v14h-20z" fill={brass} {...ink} strokeWidth={3} />
      <path d="M126 60h34v28h-34zM112 66h14v16h-14z" fill={brass} {...ink} transform="translate(68 0)" />
    </>
  ),
  mic: () => (
    <>
      <path d="M160 138v84" stroke="var(--color-wood)" strokeWidth="14" />
      <path d="M160 138v84" stroke={brass} strokeWidth="7" />
      <path d="M112 232q0-14 48-14t48 14z" fill={brass} {...ink} />
      <rect x="122" y="28" width="76" height="112" rx="38" fill="var(--color-key-white-edge)" {...ink} />
      <path d="M124 62h72M122 76h76M122 90h76M124 104h72" stroke="var(--color-wood)" strokeWidth="4" />
      <path d="M140 42v84M160 32v106M180 42v84" stroke={ivory} strokeWidth="4" strokeLinecap="round" />
      <path d="M118 78h84v14h-84z" fill={brass} {...ink} strokeWidth={3} />
      <path d="M92 60q-14 24 0 50M72 46q-24 38 0 78M228 60q14 24 0 50M248 46q24 38 0 78" fill="none" stroke="var(--color-hand-left)" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
};

export type ArtName = 'piano' | 'guitar' | 'screen' | 'cable' | 'mic';

export function Art({ name }: { name: ArtName }) {
  const Drawing = DRAWINGS[name]!;
  return (
    <svg className={`art art-${name}`} viewBox="0 -10 320 268" aria-hidden="true" focusable="false">
      <Drawing />
    </svg>
  );
}

/** Notes lancées depuis la scène quand un défi est réussi ; elles restent ensuite en place. */
export function Fanfare() {
  const notes = [
    [70, 150, -18], [128, 84, 10], [214, 40, -8], [318, 18, 14], [482, 18, -14], [586, 40, 8], [672, 84, -10], [730, 150, 18],
    [40, 236, 12], [760, 236, -12],
  ] as const;
  return (
    <svg className="fanfare" viewBox="0 0 800 300" aria-hidden="true" focusable="false">
      {notes.map(([x, y, turn], i) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <g className="fanfare-note" style={{ animationDelay: `${300 + (i % 5) * 70}ms` }}>
            {i % 3 === 2 ? (
              <path d="M0-13 11 0 0 13-11 0z" fill="var(--color-hand-left)" />
            ) : (
              <path d="M4-20v32a9 7 0 1 1-5-6v-32l17 5v9L4-12z" fill={i % 3 ? 'var(--color-curtain-light)' : 'var(--color-brass)'} />
            )}
          </g>
        </g>
      ))}
    </svg>
  );
}
