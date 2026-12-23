import type { InputError, InputSource } from '../contracts';
import { fr } from '../i18n/fr';
import { Button, Notice } from '../ui';

/** Explique le problème et propose toujours une autre entrée. */
export function InputErrorPanel({
  error,
  source,
  onRetry,
  onChoose,
  lostNote,
}: {
  error: InputError;
  source: InputSource;
  onRetry(): void;
  onChoose(source: InputSource): void;
  /** Ce qui se passe ici pendant que l'appareil manque : partie en pause, enregistrement… */
  lostNote?: string;
}) {
  const messages = source === 'midi' ? fr.midiError : fr.inputError;
  const message = messages[error.code] ?? messages.unknown;
  const lost = error.code === 'device-lost';
  // Micro perdu : il est retrouvé tout seul, sans bouton « Réessayer ».
  const text = lost && source === 'mic' ? fr.micLost : message.text;
  return (
    <Notice tone="danger">
      <p>
        <strong>{message.title}.</strong> {text} {lost && lostNote}
      </p>
      <div className="actions">
        {error.code !== 'unsupported' && error.code !== 'device-lost' && <Button onClick={onRetry}>{fr.common.retry}</Button>}
        {source !== 'mic' && <Button onClick={() => onChoose('mic')}>{fr.common.useMic}</Button>}
        <Button onClick={() => onChoose('touch')}>{fr.common.playOnScreen}</Button>
      </div>
    </Notice>
  );
}
