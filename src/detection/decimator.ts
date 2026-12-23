/**
 * Réduit la fréquence d'échantillonnage d'un facteur entier, avec filtre anti-repliement.
 * Divise le coût des analyses et retire le bruit aigu inutile.
 */
export class Decimator {
  /** Dernier échantillon produit, valable quand `push` renvoie true. */
  value = 0;
  private readonly taps: Float64Array;
  private readonly history: Float64Array;
  private position = 0;
  private phase = 0;

  constructor(readonly factor: number) {
    const length = 16 * factor + 1;
    const cutoff = 0.42 / factor;
    const middle = (length - 1) / 2;
    this.taps = new Float64Array(length);
    let sum = 0;
    for (let i = 0; i < length; i++) {
      const t = i - middle;
      const sinc = t === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * t) / (Math.PI * t);
      const window = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (length - 1));
      this.taps[i] = sinc * window;
      sum += this.taps[i]!;
    }
    for (let i = 0; i < length; i++) this.taps[i]! /= sum;
    // Historique doublé : la fenêtre de calcul reste toujours contiguë.
    this.history = new Float64Array(2 * length);
  }

  push(sample: number): boolean {
    const { taps, history } = this;
    const length = taps.length;
    history[this.position] = sample;
    history[this.position + length] = sample;
    this.position = (this.position + 1) % length;
    this.phase++;
    if (this.phase < this.factor) return false;
    this.phase = 0;
    let sum = 0;
    for (let i = 0; i < length; i++) sum += taps[i]! * history[this.position + i]!;
    this.value = sum;
    return true;
  }
}
