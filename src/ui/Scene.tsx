/** Rideau ouvert : large en haut, retenu par une embrasse de laiton, évasé en bas. */
const FOLDS = 8;
const at = (i: number, width: number) => (i / FOLDS) * width;
const fold = (i: number) =>
  `M${at(i, 200)} 0C${at(i, 200)} 260 ${at(i, 78)} 380 ${at(i, 78)} 560C${at(i, 78)} 640 ${at(i, 120)} 700 ${at(i, 120)} 800` +
  `H${at(i + 1, 120)}C${at(i + 1, 120)} 700 ${at(i + 1, 78)} 640 ${at(i + 1, 78)} 560C${at(i + 1, 78)} 380 ${at(i + 1, 200)} 260 ${at(i + 1, 200)} 0z`;
const VELVET = ['var(--color-curtain)', 'var(--color-curtain-dark)', 'var(--color-curtain-light)', 'var(--color-curtain-dark)'];

function Curtain({ side }: { side: 'left' | 'right' }) {
  return (
    <svg className={`scene-curtain scene-curtain-${side}`} viewBox="0 0 200 800" preserveAspectRatio="none">
      {Array.from({ length: FOLDS }, (_, i) => (
        <path key={i} d={fold(i)} fill={VELVET[i % VELVET.length]} />
      ))}
      <path d="M0 546q44 16 84 0v22q-42 16-84 0z" fill="var(--color-brass)" />
    </svg>
  );
}

/** Décor de théâtre, derrière le contenu d'un écran `page`. Purement décoratif. */
export function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-floor" />
      <Curtain side="left" />
      <Curtain side="right" />
      <svg className="scene-valance">
        <defs>
          <pattern id="frange" width="56" height="24" patternUnits="userSpaceOnUse">
            <path d="M0 0h56v8Q28 34 0 8z" fill="var(--color-brass)" />
            <path d="M0 0h56v4Q28 29 0 4z" fill="var(--color-curtain)" />
            <path d="M0 0h10v9L0 4zM46 0h10v4l-10 5z" fill="var(--color-curtain-dark)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#frange)" />
      </svg>
    </div>
  );
}
