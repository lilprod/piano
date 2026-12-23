import { useCallback, useEffect, useRef } from 'react';
import { services } from '../../app/services';
import { fr } from '../../i18n/fr';
import { chordLabel } from '../../i18n/notes';
import { Button } from '../../ui';
import { useApp } from '../store';
import type { PlayableChord } from './chords';

const HOLD_MS = 300;

/** Un bouton par accord : toutes ses cordes sont jouées d'un coup, au doigt ou avec 1, 2, 3… */
export function ChordPad({ chords }: { chords: PlayableChord[] }) {
  const noteNames = useApp((s) => s.settings?.noteNames);
  const held = useRef(new Map<number, number[]>());

  /** Relâche tout : une corde encore tenue n'émettrait pas de nouvelle attaque. */
  const releaseAll = useCallback(() => {
    held.current.forEach((midis, timer) => {
      window.clearTimeout(timer);
      midis.forEach((midi) => services.inputs.touch.release(midi));
    });
    held.current.clear();
  }, []);

  const strum = useCallback((midis: number[]) => {
    void services.audio.unlock();
    releaseAll();
    midis.forEach((midi) => services.inputs.touch.press(midi));
    const timer = window.setTimeout(() => {
      held.current.delete(timer);
      midis.forEach((midi) => services.inputs.touch.release(midi));
    }, HOLD_MS);
    held.current.set(timer, midis);
  }, [releaseAll]);

  useEffect(() => releaseAll, [releaseAll]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
      const chord = digit && !event.repeat && !event.ctrlKey && !event.metaKey && chords[Number(digit) - 1];
      if (chord) strum(chord.midis);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chords, strum]);

  return (
    <div className="chord-pad" role="group" aria-label={fr.chords.group}>
      {chords.map((chord, i) => (
        <Button
          key={chord.name}
          aria-label={fr.chords.play(chordLabel(chord.name, noteNames), i + 1)}
          // Au doigt et à la souris, le son part à l'appui ; au clavier, au « clic ».
          onPointerDown={() => strum(chord.midis)}
          onClick={(event) => event.detail === 0 && strum(chord.midis)}
        >
          <span className="chord-name">{chordLabel(chord.name, noteNames)}</span>
          <kbd aria-hidden="true">{i + 1}</kbd>
        </Button>
      ))}
    </div>
  );
}
