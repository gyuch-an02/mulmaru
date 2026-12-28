import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Draws in software, so it also shows that a browser without WebGPU can start the game.
test('@boot the title appears and a new game answers the keys', async ({ page }) => {
  test.setTimeout(240_000); const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewportSize({ width: 480, height: 270 }); await page.goto(`${pathToFileURL(resolve('dist-single/index.html'))}?seed=7&manual=1`);
  await page.waitForFunction(() => window.game?.scene === 'title', undefined, { timeout: 200_000 });
  await page.evaluate(() => window.game!.step(3, false));
  await page.click('[data-to=alone]'); await page.click('[data-diff=normal]'); await page.click('[data-next]'); await page.click('[data-start]'); await page.waitForFunction(() => window.game?.scene === 'play' && !!window.game.state);
  const walked = await page.evaluate(() => { const g = window.game!, at = () => g.state as { x: number; z: number }; g.step(20, false); const a = { ...at() }; g.hold('KeyS', true); g.step(40, false); g.hold('KeyS', false); return Math.hypot(at().x - a.x, at().z - a.z); });
  const quick = () => page.evaluate(() => getComputedStyle(document.querySelector('.bar')!).visibility), turn = async () => { await page.keyboard.press('Tab'); await page.evaluate(() => window.game!.step(3, false)); };
  await turn(); expect(await quick()).toBe('hidden'); await turn(); expect(await quick()).toBe('visible'); // the book hides the quick slots only while it is open
  expect(walked).toBeGreaterThan(0.5); expect(errors).toEqual([]);
});
