/** Les 20 leçons et les 5 chansons de chaque instrument, jouées d'un bout à l'autre. */
import { expect, test } from '@playwright/test';
import { createContentCatalog } from '../src/content';
import { installerHorloge, installerPiano, jouerPartition, surveiller } from './aides';

const content = createContentCatalog();
test.describe.configure({ mode: 'parallel' });

for (const [instrument, nom] of [['piano', /^Piano/], ['guitar', /^Guitare/]] as const) {
  test(`${instrument} : 20 leçons enchaînées puis 5 chansons, sans erreur`, async ({ page }) => {
    test.setTimeout(100_000);
    const erreurs = surveiller(page);
    await installerPiano(page);
    await installerHorloge(page);
    await page.goto('/');
    await page.getByRole('button', { name: nom }).click();
    await page.getByRole('button', { name: /Pas encore/ }).click();
    await expect(page).toHaveURL(/lecon/);
    // Entrée MIDI choisie dans les réglages : le piano simulé joue aussi les notes de guitare.
    await page.goto('/#/reglages');
    await page.getByRole('combobox').selectOption('midi');

    const ids = content.worlds(instrument).flatMap((world) => world.lessonIds);
    expect(ids).toHaveLength(20);
    await page.goto(`/#/lecon/${ids[0]}`);

    for (const [rang, id] of ids.entries()) {
      const lesson = content.lesson(id)!;
      await test.step(id, async () => {
        await expect(page.getByRole('heading', { level: 1, name: lesson.title })).toBeVisible();
        for (const step of lesson.steps) {
          if (step.kind === 'explain' || step.kind === 'gesture') {
            await page.getByRole('button', { name: 'Continuer', exact: true }).click();
          } else if (step.kind === 'practice') {
            await jouerPartition(page, content.chart(step.chartId)!, step.speed);
            await page.getByRole('button', { name: 'Continuer', exact: true }).click();
          } else {
            await jouerPartition(page, content.chart(step.chartId)!);
            await expect(page.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible();
          }
        }
        const suivant = page.getByRole('button', { name: 'Leçon suivante' });
        if (rang < ids.length - 1) await suivant.click();
        else await expect(suivant).toHaveCount(0);
      });
    }

    const songs = content.songs(instrument);
    expect(songs).toHaveLength(5);
    for (const song of songs) {
      await test.step(song.id, async () => {
        await page.goto(`/#/chansons/${song.id}`);
        await jouerPartition(page, song);
        await expect(page.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible();
      });
    }
    // Rechargement : la progression et les badges « Concert » (vrai instrument) sont conservés.
    await page.goto('/#/');
    await page.reload();
    await expect(page.getByText('Tu as terminé toutes les leçons. Bravo !')).toBeVisible();
    await page.goto('/#/aventure');
    for (const world of content.worlds(instrument)) {
      await expect(page.getByText(`Concert : ${world.title}`, { exact: true }).last()).toBeVisible();
    }
    expect(erreurs).toEqual([]);
  });
}
