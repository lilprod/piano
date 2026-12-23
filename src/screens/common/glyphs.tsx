/** Deux pictogrammes absents de src/ui (à y reprendre) : cadenas et note de difficulté. */
export function Lock() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zm2 0h6V7a3 3 0 0 0-6 0zm2 4v4h2v-4z"
      />
    </svg>
  );
}

export function Difficulty({ level, label }: { level: number; label: string }) {
  return (
    <span className="difficulty" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} className={n <= level ? 'note note-on' : 'note'} viewBox="0 0 14 24" aria-hidden="true">
          <path d="M7 2v13.500a5 4 0 1 0 2 3.200V8l4 3V7z" />
        </svg>
      ))}
    </span>
  );
}
