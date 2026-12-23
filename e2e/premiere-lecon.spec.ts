import { expect, test, type Page } from '@playwright/test';

/** Temps des notes du défi des leçons piano-1-1 et guitar-1-1 (60 BPM, une seconde par temps). */
const DEFI = [0, 2, 4, 5, 8, 10, 12, 13, 15];
const DECOMPTE = 4;

type Jeu = 'midi' | 'clavier';
interface FauxPiano {
  jouer(midi: number): void;
  brancher(oui: boolean): void;
}
declare global {
  interface Window {
    fauxPiano: FauxPiano;
  }
}

/** Remplace Web MIDI par un piano simulé. */
async function installerPiano(page: Page) {
  await page.addInitScript(() => {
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
    window.fauxPiano = {
      jouer: (midi) => {
        envoyer(0x90, midi, 90);
        setTimeout(() => envoyer(0x80, midi, 0), 150);
      },
      brancher: (oui) => {
        port.state = oui ? 'connected' : 'disconnected';
        if (oui) inputs.set('p1', port);
        else inputs.delete('p1');
        access.onstatechange?.({ port });
      },
    };
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: () => Promise.resolve(access) });
  });
}

/** Clique sur Commencer, puis joue aux temps donnés, depuis la page pour rester précis. */
async function jouerEnRythme(page: Page, jeu: Jeu) {
  await page.getByRole('button', { name: 'Commencer', exact: true }).evaluate(
    (bouton, { temps, jeu }) => {
      (bouton as HTMLButtonElement).click();
      const touche = (type: string) =>
        window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyD', key: 'd', bubbles: true }));
      for (const t of temps)
        setTimeout(() => {
          if (jeu === 'midi') window.fauxPiano.jouer(60);
          else {
            touche('keydown');
            setTimeout(() => touche('keyup'), 150);
          }
        }, t * 1000);
    },
    { temps: DEFI.map((t) => t + DECOMPTE), jeu },
  );
}

function surveiller(page: Page) {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  return erreurs;
}

const continuer = (page: Page) => page.getByRole('button', { name: 'Continuer', exact: true }).click();

test('piano numérique : du premier lancement aux étoiles', async ({ page }, info) => {
  test.setTimeout(90_000);
  const erreurs = surveiller(page);
  await installerPiano(page);
  await page.goto('/');

  await page.getByRole('button', { name: /^Piano/ }).click();
  await page.getByRole('button', { name: /Oui, j’en ai un/ }).click();
  await page.getByRole('button', { name: /Piano numérique/ }).click();
  await page.getByRole('button', { name: 'Chercher mon piano' }).click();
  await expect(page.getByText('Piano détecté : Piano simulé')).toBeVisible();
  await page.getByRole('button', { name: 'Essayer 3 notes' }).click();
  for (const midi of [60, 62, 64]) {
    await page.evaluate((m) => window.fauxPiano.jouer(m), midi);
    await page.waitForTimeout(250);
  }
  await expect(page.getByText('Je t’entends très bien !')).toBeVisible();
  await page.getByRole('button', { name: 'Commencer ma première leçon' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Le do central' })).toBeVisible();
  await continuer(page); // on découvre
  await continuer(page); // le bon geste

  // Mode attente : une fausse note ne fait pas avancer, la bonne oui.
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.getByText('J’attends ta note.')).toBeVisible({ timeout: 10_000 });
  await page.evaluate(() => window.fauxPiano.jouer(61));
  await page.waitForTimeout(300);
  await expect(page.getByText('J’attends ta note.')).toBeVisible();

  // Câble débranché en pleine partie, puis rebranché.
  await page.evaluate(() => window.fauxPiano.brancher(false));
  await expect(page.getByText('Câble débranché')).toBeVisible();
  await page.evaluate(() => window.fauxPiano.brancher(true));
  await expect(page.getByText('C’est rebranché !', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Reprendre' }).click();
  await expect(page.getByText('J’attends ta note.')).toBeVisible();

  await page.getByRole('button', { name: 'Passer cette étape' }).click();
  await page.getByRole('button', { name: 'Passer cette étape' }).click();

  await jouerEnRythme(page, 'midi');
  await page.waitForTimeout(6500);
  await expect(page.locator('.hud')).toContainText('100 %'); // sans compter les notes à venir
  await page.screenshot({ path: info.outputPath('defi-piano.png') });
  await expect(page.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText('Joué sur ton instrument')).toBeVisible();
  await page.screenshot({ path: info.outputPath('resultat-piano.png'), fullPage: true });

  // Les progrès survivent au rechargement : 100 XP de précision et 50 de première réussite.
  await page.goto('/#/');
  await page.reload();
  await expect(page.getByText('150 XP')).toBeVisible();
  await expect(page.getByText('Série : 1 jour')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('guitare à l’écran : la première leçon donne des étoiles', async ({ page }, info) => {
  test.setTimeout(90_000);
  const erreurs = surveiller(page);
  await page.goto('/');
  await page.getByRole('button', { name: /^Guitare/ }).click();
  await page.getByRole('button', { name: /Pas encore/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'La première corde' })).toBeVisible();
  await continuer(page);
  await page.getByRole('button', { name: 'Passer cette étape' }).click();
  await page.getByRole('button', { name: 'Passer cette étape' }).click();

  await jouerEnRythme(page, 'clavier');
  await page.waitForTimeout(6500);
  await page.screenshot({ path: info.outputPath('defi-guitare.png') });
  await expect(page.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText('Joué à l’écran')).toBeVisible();
  expect(erreurs).toEqual([]);
});
