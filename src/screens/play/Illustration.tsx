import { fr } from '../../i18n/fr';
import { Mascot } from '../../ui';
import { useApp } from '../store';
import { GUITAR } from './drawings/guitar';
import { Mirrored } from './drawings/parts';
import { PIANO } from './drawings/piano';

const DRAWINGS = { ...PIANO, ...GUITAR };

/** Dessin d'un geste ; un identifiant inconnu donne la mascotte, sans casser la page. */
export function Illustration({ id }: { id: string }) {
  const leftHanded = useApp((s) => s.settings?.leftHanded);
  const Drawing = Object.hasOwn(DRAWINGS, id) ? DRAWINGS[id] : undefined;
  if (!Drawing) {
    return (
      <div className="illustration">
        <Mascot mood="cheer" />
      </div>
    );
  }
  // Un gaucher tient la guitare dans l'autre sens ; le piano, lui, ne change pas.
  const mirrored = Boolean(leftHanded) && Object.hasOwn(GUITAR, id);
  return (
    <svg className="illustration" viewBox="0 0 240 170" role="img" aria-label={fr.gesture.illustration}>
      <Mirrored value={mirrored}>
        <g transform={mirrored ? 'translate(240 0) scale(-1 1)' : undefined}>
          <Drawing />
        </g>
      </Mirrored>
    </svg>
  );
}
