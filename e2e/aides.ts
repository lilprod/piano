/** Aides communes : piano MIDI simulé, horloge AudioContext pilotée, surveillance de la console. */
import { expect, type Page } from '@playwright/test';
import type { Chart } from '../src/contracts';

export interface FauxPiano {
  jouer(midi: number): void;
  brancher(oui: boolean): void;
}
declare global {
  interface Window {
    fauxPiano: FauxPiano;
    /** `t` null : horloge réelle ; sinon l'horloge AudioContext est figée à `t` secondes. */
    horloge: { t: number | null };
  }
}

/** Remplace Web MIDI par un piano simulé, branché ou non à l'ouverture. */
export async function installerPiano(page: Page, branche = true) {
  await page.addInitScript((branche) => {
    const port = {
      id: 'p1',
      name: 'Piano simulé',
      state: 'connected',
      connection: 'open',
      type: 'input',
      onmidimessage: null as ((e: unknown) => void) | null,
      open: () => Promise.resolve(port),
      close: () => Promise.resolve(port),
    };
    const inputs = new Map([['p1', port]]);
    const access = { inputs, outputs: new Map(), onstatechange: null as ((e: unknown) => void) | null };
    const envoyer = (...data: number[]) =>
      port.onmidimessage?.({ data: new Uint8Array(data), timeStamp: performance.now() });
    const brancher = (oui: boolean) => {
      port.state = oui ? 'connected' : 'disconnected';
      if (oui) inputs.set('p1', port);
      else inputs.delete('p1');
      access.onstatechange?.({ port });
    };
    window.fauxPiano = {
      jouer: (midi) => {
        envoyer(0x90, midi, 90);
        setTimeout(() => envoyer(0x80, midi, 0), 150);
      },
      brancher,
    };
    if (!branche) brancher(false);
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: () => Promise.resolve(access) });
  }, branche);
}

/** Permet de figer puis d'avancer l'horloge du jeu : un morceau se joue en quelques images. */
export async function installerHorloge(page: Page) {
  await page.addInitScript(() => {
    const proto = BaseAudioContext.prototype;
    const reelle = Object.getOwnPropertyDescriptor(proto, 'currentTime')!.get!;
    window.horloge = { t: null };
    Object.defineProperty(proto, 'currentTime', {
      configurable: true,
      get() {
        return window.horloge.t ?? reelle.call(this);
      },
    });
  });
}

export function surveiller(page: Page) {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  return erreurs;
}

/**
 * Clique sur « Commencer » puis joue toute la partition au piano simulé, en avançant l'horloge
 * figée. Une mesure de décompte précède le morceau.
 */
export async function jouerPartition(page: Page, chart: Chart, vitesse = 1) {
  const secondes = 60 / (chart.bpm * vitesse);
  const coups = chart.notes.map((n) => ({
    midi: n.midi,
    t: (chart.beatsPerBar + n.startBeat) * secondes,
  }));
  const fin = Math.max(...chart.notes.map((n) => n.startBeat + n.durationBeats));
  const t0 = await page.evaluate(() => {
    window.horloge.t = Math.max(window.horloge.t ?? 0, performance.now() / 1000) + 1000;
    return window.horloge.t;
  });
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.locator('.stage')).not.toHaveAttribute('data-status', 'idle');
  await page.evaluate(
    async ({ coups, t0, apres }) => {
      const image = () => new Promise((ok) => requestAnimationFrame(ok));
      let dernier = -1;
      for (const { midi, t } of coups) {
        if (t !== dernier) await image();
        dernier = t;
        window.horloge.t = t0 + t;
        window.fauxPiano.jouer(midi);
      }
      await image();
      window.horloge.t = t0 + apres;
    },
    { coups, t0, apres: (chart.beatsPerBar + fin) * secondes + 3 },
  );
}
