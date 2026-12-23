/** Jeu libre, sauvegarde, entraînement, mini-jeux, accords à l'écran, micro refusé, 360 px. */
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { createContentCatalog } from '../src/content';
import { installerHorloge, installerPiano, jouerPartition, surveiller } from './aides';

const content = createContentCatalog();
test.describe.configure({ mode: 'parallel' });

async function demarrer(page: Page, instrument: RegExp, entree: 'midi' | 'touch') {
  await page.goto('/');
  await page.getByRole('button', { name: instrument }).click();
  await page.getByRole('button', { name: /Pas encore/ }).click();
  await expect(page).toHaveURL(/lecon/);
  await page.goto('/#/reglages');
  await page.getByRole('combobox').selectOption(entree);
}

test('jeu libre : enregistrer, réécouter, exporter, importer, supprimer', async ({ page }, info) => {
  const erreurs = surveiller(page);
  await installerPiano(page);
  await demarrer(page, /^Piano/, 'midi');
  await page.goto('/#/jeu-libre');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  for (const midi of [60, 64, 67]) await page.evaluate((m) => window.fauxPiano.jouer(m), midi);
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Arrêter l’enregistrement' }).click();
  const prises = page.locator('.takes li');
  await expect(prises).toHaveCount(1);
  await page.getByRole('button', { name: 'Écouter' }).click();
  await expect(page.getByRole('button', { name: 'Écouter' })).toBeVisible({ timeout: 10_000 });

  await page.goto('/#/reglages');
  const telechargement = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter mes progrès' }).click();
  const fichier = info.outputPath('sauvegarde.json');
  await (await telechargement).saveAs(fichier);
  expect(JSON.parse(await readFile(fichier, 'utf8')).recordings).toHaveLength(1);

  await page.goto('/#/jeu-libre');
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await page.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(prises).toHaveCount(0);

  await page.goto('/#/reglages');
  await page.locator('input[type=file]').setInputFiles({
    name: 'faux.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"profile":1}'),
  });
  await page.getByRole('button', { name: 'Oui, remplacer' }).click();
  await expect(page.getByText('Ce fichier n’est pas une sauvegarde MusiQuest.', { exact: false })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(fichier);
  await page.getByRole('button', { name: 'Oui, remplacer' }).click();
  await expect(page.getByText('C’est importé !')).toBeVisible();
  await page.goto('/#/jeu-libre');
  await expect(prises).toHaveCount(1);
  expect(erreurs).toEqual([]);
});

test('entraînement : boucle à demi-vitesse, puis mode attente', async ({ page }) => {
  const erreurs = surveiller(page);
  await installerPiano(page);
  await installerHorloge(page);
  await demarrer(page, /^Piano/, 'midi');
  const chart = content.chart('piano-song-frere-jacques')!;
  await page.goto(`/#/chansons/${chart.id}`);
  await page.getByRole('checkbox', { name: /Répéter/ }).check();
  await page.getByRole('slider').fill('50');
  await page.evaluate(() => (window.horloge.t = 1000));
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.getByText('Vitesse 50 %')).toBeVisible();
  const seconde = 60 / (chart.bpm * 0.5);
  // Trois tours des mesures 1 et 2 : la partie ne s'arrête pas seule.
  for (let tour = 0; tour < 3; tour += 1) {
    for (const note of chart.notes.filter((n) => n.startBeat < 8)) {
      await page.evaluate(
        ({ t, midi }) => {
          window.horloge.t = t;
          window.fauxPiano.jouer(midi);
        },
        { t: 1000 + (4 + tour * 8 + note.startBeat) * seconde, midi: note.midi },
      );
    }
  }
  await expect(page.locator('.hud')).toContainText('100 %');
  await page.getByRole('button', { name: 'Arrêter' }).click();

  await page.getByRole('checkbox', { name: /Répéter/ }).uncheck();
  await page.getByRole('combobox', { name: /Façon/ }).selectOption('wait');
  await page.getByRole('slider').fill('100');
  await jouerPartition(page, chart);
  await expect(page.getByText('Précision : 100 %', { exact: false })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('mini-jeux : oreille, rythme et défi du jour', async ({ page }) => {
  const erreurs = surveiller(page);
  await installerPiano(page);
  await installerHorloge(page);
  await demarrer(page, /^Piano/, 'midi');
  await page.goto('/#/mini-jeux/note');
  for (let question = 1; question <= 8; question += 1) {
    await expect(page.getByRole('heading', { name: `Note ${question} sur 8` })).toBeVisible();
    // La première question demande d'écouter ; les suivantes jouent la note seules.
    if (question === 1) await page.getByRole('button', { name: 'Écouter la note' }).click();
    await expect(page.locator('.ear-key').first()).toBeEnabled();
    const suite = page.locator('.ear-actions').getByRole('button', { name: /Note suivante|Voir/ });
    for (const midi of [60, 62, 64, 65, 67, 69, 71]) {
      if (await suite.count()) break;
      await page.evaluate((m) => window.fauxPiano.jouer(m), midi);
    }
    await suite.click();
  }
  await expect(page.getByRole('link', { name: 'Retour aux mini-jeux' }).first()).toBeVisible();

  for (const jeu of ['rythme', 'defi']) {
    await page.goto(`/#/mini-jeux/${jeu}`);
    await page.evaluate(() => (window.horloge.t = (window.horloge.t ?? 0) + 2000));
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    await expect(page.locator('.stage')).not.toHaveAttribute('data-status', 'idle');
    await page.evaluate(() => (window.horloge.t! += 500));
    await expect(page.getByRole('button', { name: 'Rejouer' })).toBeVisible();
  }
  expect(erreurs).toEqual([]);
});

test('guitare à l’écran : les accords au clavier, chiffres 1 à 4', async ({ page }) => {
  const erreurs = surveiller(page);
  await installerHorloge(page);
  await demarrer(page, /^Guitare/, 'touch');
  const chart = content.chart('guitar-song-amazing-grace')!;
  const accords = [...new Set(chart.notes.map((n) => n.chord!))];
  const temps = [...new Map(chart.notes.map((n) => [n.startBeat, n.chord!]))];
  await page.goto(`/#/chansons/${chart.id}`);
  await page.evaluate(() => (window.horloge.t = 1000));
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.locator('.stage')).not.toHaveAttribute('data-status', 'idle');
  await page.evaluate(
    ({ coups, fin }) => {
      for (const { t, touche } of coups) {
        window.horloge.t = 1000 + t;
        window.dispatchEvent(new KeyboardEvent('keydown', { code: `Digit${touche}` }));
      }
      window.horloge.t = 1000 + fin;
    },
    {
      coups: temps.map(([beat, chord]) => ({
        t: ((chart.beatsPerBar + beat) * 60) / chart.bpm,
        touche: accords.indexOf(chord) + 1,
      })),
      fin: 600,
    },
  );
  await expect(page.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible();
  await expect(page.getByText('Joué à l’écran')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('micro refusé : explication et jeu à l’écran proposé', async ({ page }) => {
  const erreurs = surveiller(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('refus', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^Guitare/ }).click();
  await page.getByRole('button', { name: /Oui/ }).click();
  await page.getByRole('button', { name: /^Micro/ }).click();
  await expect(page.getByText('Permission refusée.')).toBeVisible();
  await page.getByRole('button', { name: 'Jouer à l’écran' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'La première corde' })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('360 px : aucun débordement horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await demarrer(page, /^Piano/, 'touch');
  const routes = ['', 'aventure', 'chansons', 'jeu-libre', 'mini-jeux', 'outils/latence', 'reglages', 'lecon/piano-1-1', 'chansons/piano-song-jingle-bells', 'mini-jeux/note'];
  for (const route of routes) {
    await page.goto(`/#/${route}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const largeur = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(largeur, route).toBeLessThanOrEqual(360);
  }
});

test('installation : manifeste et icônes aux bonnes tailles', async ({ page }) => {
  await page.goto('/');
  const manifeste = await page.evaluate(async () => {
    const m = await (await fetch('/manifest.webmanifest')).json();
    const icones = [];
    for (const icone of m.icons) {
      const image = await createImageBitmap(await (await fetch(icone.src)).blob());
      icones.push({ annonce: icone.sizes, reel: `${image.width}x${image.height}` });
    }
    return { name: m.name, display: m.display, start: m.start_url, icones };
  });
  expect(manifeste).toMatchObject({ name: 'MusiQuest', display: 'standalone', start: '/' });
  expect(manifeste.icones.map((i) => i.annonce)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const icone of manifeste.icones) expect(icone.reel).toBe(icone.annonce);
});
