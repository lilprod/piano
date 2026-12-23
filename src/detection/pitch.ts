/** Conversions entre fréquence et numéro MIDI (la3 = 69 = 440 Hz). */

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Valeur décimale : 69.1 = la3 trop haut de 10 cents. */
export function frequencyToMidi(frequency: number): number {
  return 69 + 12 * Math.log2(frequency / 440);
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
