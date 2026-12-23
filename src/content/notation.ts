/**
 * Notation compacte des morceaux, convertie en `Chart`.
 *
 * Une voix est une chaîne de mesures séparées par `|`. Jeton : `valeur[:durée][/doigt]`, durée en temps (1 par défaut).
 * - note : `C4`, `F#3` (C4 = 60, do central) ; guitare : `B3@3` impose la corde 3
 * - silence : `r`
 * - accord au piano : `C3+E3+G3=C` ; doigt propre à une note : `C3^5+E3^3+G3^1=C`
 * - accord à la guitare : `Em` (toutes les cordes jouées du schéma)
 * Chaque mesure doit totaliser exactement `beatsPerBar`.
 */
import type { Chart, ChartNote, ChordName, GuitarString } from '../contracts';
import { CHORD_SHAPES, isChordName } from './chords';
import { openMidi, toPosition } from './guitar';

type Finger = NonNullable<ChartNote['finger']>;

export interface Voice {
  /** Obligatoire au piano, absente à la guitare. */
  hand?: 'left' | 'right';
  /** Doigté par hauteur au piano (`{ C4: 1 }`) ; un `/doigt` sur le jeton l'emporte. */
  fingers?: Record<string, Finger>;
  bars: string;
}

export type ChartSource = Omit<Chart, 'notes'> & { voices: Voice[] };

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function pitchToMidi(pitch: string): number {
  const match = /^([A-G])(#?)([0-8])$/.exec(pitch);
  if (!match) throw new Error(`Hauteur inconnue : « ${pitch} »`);
  const [, letter = '', sharp, octave] = match;
  return (Number(octave) + 1) * 12 + (SEMITONES[letter] ?? 0) + (sharp ? 1 : 0);
}

type Pending = Omit<ChartNote, 'id'>;

function parseToken(token: string, voice: Voice, instrument: Chart['instrument']) {
  const match = /^([^:/]+)(?::(\d+(?:\.\d+)?))?(?:\/([0-5]))?$/.exec(token);
  if (!match) throw new Error(`Jeton illisible : « ${token} »`);
  const [, value = '', length, finger] = match;
  const duration = length === undefined ? 1 : Number(length);
  if (!(duration > 0)) throw new Error(`Durée nulle : « ${token} »`);
  const forced = finger === undefined ? undefined : (Number(finger) as Finger);

  const notes: Omit<Pending, 'startBeat' | 'durationBeats'>[] = [];
  if (value === 'r') return { duration, notes };

  if (instrument === 'guitar') {
    if (isChordName(value)) {
      const shape = CHORD_SHAPES[value];
      if (!shape) throw new Error(`Aucun schéma de guitare pour l'accord ${value}`);
      shape.frets.forEach((fret, index) => {
        if (fret === null) return;
        const string = (6 - index) as GuitarString;
        const chordFinger = shape.fingers[index] ?? 0;
        notes.push({ midi: openMidi(string) + fret, string, fret, finger: chordFinger, chord: value });
      });
      return { duration, notes };
    }
    const [pitch = '', wanted] = value.split('@');
    const midi = pitchToMidi(pitch);
    const { string, fret } = toPosition(midi, wanted === undefined ? undefined : Number(wanted));
    // Première position : le doigt porte le numéro de la case.
    notes.push({ midi, string, fret, finger: forced ?? (Math.min(fret, 4) as Finger) });
    return { duration, notes };
  }

  const [pitches = '', chord] = value.split('=');
  if (chord !== undefined && !isChordName(chord)) throw new Error(`Accord inconnu : « ${chord} »`);
  for (const part of pitches.split('+')) {
    const [pitch = '', own] = part.split('^');
    if (own !== undefined && !/^[1-5]$/.test(own)) throw new Error(`Doigt illisible : « ${token} »`);
    const fingering = own === undefined ? (forced ?? voice.fingers?.[pitch]) : (Number(own) as Finger);
    notes.push({
      midi: pitchToMidi(pitch),
      ...(voice.hand && { hand: voice.hand }),
      ...(fingering !== undefined && { finger: fingering }),
      ...(chord !== undefined && { chord: chord as ChordName }),
    });
  }
  return { duration, notes };
}

export function buildChart(source: ChartSource): Chart {
  const { voices, ...meta } = source;
  const notes: Pending[] = [];

  for (const voice of voices) {
    voice.bars.split('|').forEach((bar, barIndex) => {
      let beat = barIndex * meta.beatsPerBar;
      for (const token of bar.trim().split(/\s+/).filter(Boolean)) {
        const parsed = parseToken(token, voice, meta.instrument);
        for (const note of parsed.notes) {
          notes.push({ ...note, startBeat: beat, durationBeats: parsed.duration });
        }
        beat += parsed.duration;
      }
      const length = beat - barIndex * meta.beatsPerBar;
      if (length !== meta.beatsPerBar) {
        throw new Error(`${meta.id}, mesure ${barIndex + 1} : ${length} temps au lieu de ${meta.beatsPerBar}`);
      }
    });
  }

  notes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  return { ...meta, notes: notes.map((note, index) => ({ id: `${meta.id}-n${index + 1}`, ...note })) };
}
