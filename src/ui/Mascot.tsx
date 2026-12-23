import { fr } from '../i18n/fr';

export type Mood = 'idle' | 'happy' | 'cheer';

/** « Tic », un petit métronome en bois : son balancier de laiton réagit au jeu. */
export function Mascot({ mood = 'idle' }: { mood?: Mood }) {
  return (
    <svg className={`mascot mascot-${mood}`} viewBox="0 0 120 120" role="img" aria-label={fr.mascot[mood]}>
      <g className="mascot-body">
        <path d="M42 14h36l20 92H22z" fill="var(--color-wood-light)" stroke="var(--color-wood)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M48 22h24l13 62H35z" fill="var(--color-surface)" />
        <rect x="16" y="104" width="88" height="10" rx="5" fill="var(--color-wood)" />
        <g className="mascot-arm">
          <path d="M60 92V30" stroke="var(--color-brass-strong)" strokeWidth="4" strokeLinecap="round" />
          <path d="m52 30 16 0-3 12H55z" fill="var(--color-brass)" stroke="var(--color-wood)" strokeWidth="2" />
        </g>
        <g fill="var(--color-wood)" stroke="var(--color-wood)" strokeWidth="3.5" strokeLinecap="round">
          {mood === 'happy' ? (
            <>
              <path d="M45 62q5-8 10 0M65 62q5-8 10 0" fill="none" />
              <path d="M50 72q10 14 20 0z" />
            </>
          ) : (
            <>
              <circle cx="50" cy="60" r="3" />
              {mood === 'cheer' ? <path d="M65 60h10" fill="none" /> : <circle cx="70" cy="60" r="3" />}
              <path d={mood === 'cheer' ? 'M50 72q10 10 20 0' : 'M52 74q8 5 16 0'} fill="none" />
            </>
          )}
        </g>
        <path d="M46 90h28" stroke="var(--color-curtain)" strokeWidth="6" strokeLinecap="round" />
      </g>
      {mood === 'happy' && (
        <g className="mascot-note" fill="var(--color-curtain)">
          <path d="M100 22v22a7 6 0 1 1-4-5V16l16 4v7l-12-3z" />
          <path d="M16 34v18a6 5 0 1 1-4-4V30l10 3v5z" />
        </g>
      )}
    </svg>
  );
}
