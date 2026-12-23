import type { InputError, InputSource } from '../contracts';
import { fr } from '../i18n/fr';
import { Button, Notice } from '../ui';

/** Explique le problème et propose toujours une autre entrée. */
export function InputErrorPanel({
  error,
  source,
  onRetry,
  onChoose,
}: {
  error: InputError;
  source: InputSource;
  onRetry(): void;
  onChoose(source: InputSource): void;
}) {
  const messages = source === 'midi' ? fr.midiError : fr.inputError;
  const message = messages[error.code] ?? messages.unknown;
  return (
    <Notice tone="danger">
      <p>
        <strong>{message.title}.</strong> {message.text}
      </p>
      <div className="actions">
        {error.code !== 'unsupported' && error.code !== 'device-lost' && <Button onClick={onRetry}>{fr.common.retry}</Button>}
        {source !== 'mic' && <Button onClick={() => onChoose('mic')}>{fr.common.useMic}</Button>}
        <Button onClick={() => onChoose('touch')}>{fr.common.playOnScreen}</Button>
      </div>
    </Notice>
  );
}
