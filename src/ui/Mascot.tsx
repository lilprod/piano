import { fr } from '../i18n/fr';

export type Mood = 'idle' | 'happy' | 'cheer';

const line = { fill: 'none', stroke: 'var(--color-wood)', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** « Tic », un petit métronome en bois : son balancier de laiton bat au-dessus de sa tête. */
export function Mascot({ mood = 'idle' }: { mood?: Mood }) {
  const happy = mood === 'happy';
  return (
    <svg className={`mascot mascot-${mood}`} viewBox="0 0 120 130" role="img" aria-label={fr.mascot[mood]}>
      <g className="mascot-body">
        <g className="mascot-arm">
          <path d="M60 74V8" stroke="var(--color-brass-light)" strokeWidth="4" strokeLinecap="round" />
          <path d="M49 12h22l-4 17H53z" fill="var(--color-brass)" stroke="var(--color-wood)" strokeWidth="3" strokeLinejoin="round" />
        </g>
        {/* Bras : levés quand la note est réussie, un poing levé pour encourager. */}
        <path d={happy ? 'M29 82Q14 74 12 56M91 82q15-8 17-26' : mood === 'cheer' ? 'M27 88q-13 6-12 16M91 82q16-6 14-24' : 'M27 88q-13 6-12 16M93 88q13 6 12 16'} {...line} stroke="var(--color-wood-honey)" strokeWidth={7} />
        <path d="M44 120v6h-9M76 120v6h9" {...line} stroke="var(--color-wood-honey)" strokeWidth={6} />
        <path d="M46 42h28q5 0 6.500 5L97 114q1.500 7-6 7H29q-7.500 0-6-7l16.500-67q1.500-5 6.500-5z" fill="var(--color-wood-honey)" stroke="var(--color-wood)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M78 48 94 114q1 3-3 3H78z" fill="var(--color-wood-warm)" />
        <path d="M47 50h26l10 45H37z" fill="var(--color-surface)" stroke="var(--color-wood)" strokeWidth="3" strokeLinejoin="round" />
        <g fill="var(--color-wood)">
          {happy ? (
            <>
              <path d="M44 70q6-9 11 0M65 70q6-9 11 0" {...line} />
              <path d="M49 77h22q-2 13-11 13T49 77z" />
              <path d="M54 87q6-5 12 0-6 5-12 0z" fill="var(--color-curtain-light)" />
            </>
          ) : (
            <>
              <circle cx="50" cy="69" r="4.500" />
              {mood === 'cheer' ? <path d="M65 69q5-4 10 0" {...line} /> : <circle cx="70" cy="69" r="4.500" />}
              <path d={mood === 'cheer' ? 'M50 79q10 11 20 0' : 'M53 80q7 6 14 0'} {...line} />
            </>
          )}
          <path d="M39 79h5M76 79h5" stroke="var(--color-curtain-light)" strokeWidth="4" strokeLinecap="round" />
        </g>
        <path d="m60 105-13-7v14zM60 105l13-7v14z" fill="var(--color-curtain)" stroke="var(--color-wood)" strokeWidth="2.500" strokeLinejoin="round" />
        <circle cx="60" cy="105" r="3.500" fill="var(--color-curtain-light)" stroke="var(--color-wood)" strokeWidth="2" />
      </g>
      {happy && (
        <g className="mascot-note" fill="var(--color-brass)">
          <path d="M104 20v18a6.500 5.500 0 1 1-4-5V14l14 4v7l-10-3z" />
          <path d="M14 26v16a6 5 0 1 1-4-4V21l10 3v6z" />
        </g>
      )}
    </svg>
  );
}
