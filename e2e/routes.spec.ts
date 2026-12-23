import { expect, test } from '@playwright/test';

const routes = [
  ['', 'home'],
  ['aventure', 'adventure'],
  ['lecon/piano-1-1', 'lesson'],
  ['chansons', 'songs'],
  ['jeu-libre', 'freePlay'],
  ['mini-jeux', 'miniGames'],
  ['outils', 'tools'],
  ['reglages', 'settings'],
] as const;

for (const [path, name] of routes) {
  test(`la route #/${path} s'ouvre`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

    await page.goto(`/#/${path}`);

    await expect(page.locator(`[data-route="${name}"]`)).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("l'application se recharge hors ligne", async ({ page, context }) => {
  await page.goto('/#/reglages');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('[data-route="settings"]')).toBeVisible();
});
