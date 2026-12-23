/** Bugs 1, 2, 5 et 7 de docs/QA.md : piano absent, débranché, et focus après une suppression. */
import { expect, test, type Page } from '@playwright/test';
import { installerPiano, surveiller } from './aides';

/** Choisit le piano comme entrée, sans passer par le premier lancement. */
async function jouerAuPiano(page: Page) {
  await page.goto('/#/reglages');
  await page.getByRole('combobox').selectOption('midi');
}

const brancher = (page: Page, oui: boolean) => page.evaluate((o) => window.fauxPiano.brancher(o), oui);

async function enregistrerUnePrise(page: Page) {
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await page.evaluate(() => window.fauxPiano.jouer(60));
  await page.getByRole('button', { name: 'Arrêter l’enregistrement' }).click();
}

test('bug 1 : un piano allumé après coup est trouvé tout seul', async ({ page }) => {
  const erreurs = surveiller(page);
  await installerPiano(page, false);
  await jouerAuPiano(page);

  for (const route of ['jeu-libre', 'lecon/piano-1-1', 'mini-jeux/note']) {
    await brancher(page, false);
    await page.goto(`/#/${route}`);
    await expect(page.getByText('Aucun piano branché')).toBeVisible();
    await brancher(page, true);
    await expect(page.getByText('Aucun piano branché')).toBeHidden();
  }

  await page.goto('/#/jeu-libre');
  await enregistrerUnePrise(page);
  await expect(page.locator('.takes li')).toHaveCount(1);
  expect(erreurs).toEqual([]);
});

test('jeu libre : les touches à l’écran marchent même sans le piano choisi', async ({ page }) => {
  await installerPiano(page, false);
  await jouerAuPiano(page);
  await page.goto('/#/jeu-libre');
  await expect(page.getByText('Aucun piano branché')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await page.locator('canvas').click({ position: { x: 40, y: 150 } });
  await page.getByRole('button', { name: 'Arrêter l’enregistrement' }).click();
  await expect(page.locator('.takes li')).toHaveCount(1);
});

test('bug 2 : « Reprendre » attend le retour du piano', async ({ page }) => {
  await installerPiano(page);
  await jouerAuPiano(page);
  await page.goto('/#/chansons');
  await page.locator('a.song').first().click();
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

  await brancher(page, false);
  const reprendre = page.getByRole('button', { name: 'Reprendre' });
  await expect(reprendre).toBeDisabled();
  await expect(page.getByText('Rebranche ton piano pour reprendre.')).toBeVisible();
  await reprendre.click({ force: true });
  await page.keyboard.press('Escape');
  await expect(page.locator('.stage')).toHaveAttribute('data-status', 'paused');
  await expect(page.getByRole('button', { name: 'Jouer à l’écran' })).toBeVisible();

  await brancher(page, true);
  await expect(reprendre).toBeEnabled();
  await reprendre.click();
  await expect(page.locator('.stage')).not.toHaveAttribute('data-status', 'paused');
});

test('bug 5 : en jeu libre, le débranchement parle de l’enregistrement', async ({ page }) => {
  await installerPiano(page);
  await jouerAuPiano(page);
  await page.goto('/#/jeu-libre');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await brancher(page, false);
  await expect(page.getByText('Câble débranché')).toBeVisible();
  await expect(page.getByText('L’enregistrement continue')).toBeVisible();
  await expect(page.getByText('La partie est en pause')).toBeHidden();
});

test('bug 7 : après une suppression au clavier, le focus reste dans les prises', async ({ page }) => {
  await installerPiano(page);
  await jouerAuPiano(page);
  await page.goto('/#/jeu-libre');
  await enregistrerUnePrise(page);
  await enregistrerUnePrise(page);
  await expect(page.locator('.takes li')).toHaveCount(2);

  const supprimer = async () => {
    await page.getByRole('button', { name: 'Supprimer', exact: true }).first().press('Enter');
    await page.getByRole('button', { name: 'Oui, supprimer' }).press('Enter');
  };
  await supprimer();
  await expect(page.locator('.takes li')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Écouter' })).toBeFocused();
  await supprimer();
  await expect(page.getByRole('heading', { name: 'Tes prises' })).toBeFocused();
});
