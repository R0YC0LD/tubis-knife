import { expect, test, type Page } from '@playwright/test';

type Scene = { state: string; run?: { knivesThrown: number; score: number }; spec?: { index: number } };

async function scene(page: Page): Promise<Scene> {
  return page.evaluate(() => {
    const s = (window as unknown as { __tk: { game: { scene: { scenes: Scene[] } } } }).__tk.game.scene.scenes[0];
    return { state: s.state, run: s.run && { knivesThrown: s.run.knivesThrown, score: s.run.score }, spec: s.spec && { index: s.spec.index } };
  });
}

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page.getByTestId('menu')).toBeVisible();
  return errors;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e-cleared')) {
      localStorage.clear();
      sessionStorage.setItem('e2e-cleared', '1');
    }
    Object.defineProperty(navigator, 'language', { get: () => 'en-US' });
  });
});

test('menu loads under the base path without errors', async ({ page }) => {
  const errors = await boot(page);
  await expect(page).toHaveURL(/\/tubis-knife\/$/);
  await expect(page.getByTestId('play')).toBeVisible();
  await expect(page.locator('#game canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a run starts, throws register and a miss steps back up to 3 levels', async ({ page }) => {
  const errors = await boot(page);
  await page.getByTestId('play').click();
  await expect.poll(async () => (await scene(page)).state, { timeout: 5000 }).toBe('playing');
  const canvas = page.locator('#game canvas');
  const box = (await canvas.boundingBox())!;
  for (let i = 0; i < 3; i++) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
    await page.waitForTimeout(450);
  }
  expect((await scene(page)).run!.knivesThrown).toBeGreaterThanOrEqual(3);

  const level = (await scene(page)).spec!.index;
  for (let i = 0; i < 60; i++) {
    if ((await scene(page)).state === 'failed') break;
    await page.keyboard.press('Space');
    await page.waitForTimeout(40);
  }
  expect((await scene(page)).state).toBe('failed');
  await expect.poll(async () => (await scene(page)).state, { timeout: 5000 }).toBe('playing');
  expect((await scene(page)).spec!.index).toBe(Math.max(1, level - 3));
  await expect(page.getByTestId('gameover')).toHaveCount(0);

  await page.keyboard.press('KeyP');
  await page.getByTestId('quit').click();
  await expect(page.getByTestId('continue')).toBeVisible();
  expect(errors).toEqual([]);
});

test('hardcore ends the run on a miss', async ({ page }) => {
  await boot(page);
  await page.getByTestId('modes').click();
  await page.getByTestId('mode-hardcore').click();
  await expect.poll(async () => (await scene(page)).state, { timeout: 5000 }).toBe('playing');
  for (let i = 0; i < 80; i++) {
    const s = await scene(page);
    if (s.state === 'failed' || s.state === 'over') break;
    await page.keyboard.press('Space');
    await page.waitForTimeout(30);
  }
  await expect(page.getByTestId('gameover')).toBeVisible({ timeout: 8000 });
  await page.getByTestId('over-menu').click();
  await expect(page.getByTestId('menu')).toBeVisible();
});

test('pause and resume', async ({ page }) => {
  await boot(page);
  await page.getByTestId('play').click();
  await expect.poll(async () => (await scene(page)).state, { timeout: 5000 }).toBe('playing');
  await page.keyboard.press('KeyP');
  await expect(page.getByTestId('pause')).toBeVisible();
  expect((await scene(page)).state).toBe('paused');
  await page.getByTestId('resume').click();
  await expect(page.getByTestId('pause')).toBeHidden();
});

test('shop opens with a live preview and knife grid', async ({ page }) => {
  await boot(page);
  await page.getByTestId('shop').click();
  await expect(page.getByTestId('shop')).toBeVisible();
  expect(await page.locator('.knife-tile').count()).toBeGreaterThanOrEqual(60);
  await page.getByTestId('back').click();
  await expect(page.getByTestId('menu')).toBeVisible();
});

test('language switch applies and survives a reload', async ({ page }) => {
  await boot(page);
  await page.getByTestId('settings').click();
  await page.getByTestId('lang').getByRole('button', { name: 'Türkçe' }).click();
  await page.getByTestId('back').click();
  await expect(page.getByTestId('play')).toContainText('OYNA', { ignoreCase: true });
  await page.reload();
  await expect(page.getByTestId('play')).toContainText('OYNA', { ignoreCase: true });
});

test('modes, daily, collection and stats screens open', async ({ page }) => {
  await boot(page);
  for (const [tab, screen] of [['modes', 'mode-endless'], ['daily', 'daily-start'], ['collection', 'collection'], ['stats', 'stats']] as const) {
    await page.getByTestId(tab).click();
    await expect(page.getByTestId(screen)).toBeVisible();
    await page.getByTestId('back').click();
    await expect(page.getByTestId('menu')).toBeVisible();
  }
});

test('plays offline after the first visit', async ({ page, context }) => {
  await boot(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByTestId('menu')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('menu')).toBeVisible();
  await page.getByTestId('play').click();
  await expect.poll(async () => (await scene(page)).state, { timeout: 5000 }).toBe('playing');
  await context.setOffline(false);
});
