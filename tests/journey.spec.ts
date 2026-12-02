import { expect, test, type Page } from '@playwright/test';

/** Collects console errors, ignoring a known dev-only React warning from Drei's <Html> labels. */
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('synchronously unmount')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const frame = (page: Page) =>
  page.evaluate(() => (window as unknown as { __renderInfo?: () => { frame: number } }).__renderInfo?.().frame ?? 0);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('group', { name: '3D view controls' })).toBeVisible({ timeout: 30_000 });
});

test('select, walk into a room, explore, and return', async ({ page }) => {
  const errors = trackErrors(page);
  await expect(page.getByRole('radio')).toHaveCount(3);

  await page.getByRole('radio', { name: /Room 2106/ }).check();
  await expect(page.getByRole('status')).toHaveText(/Room 2106, floor 21, Premium King, Skyline view selected/);

  await page.getByRole('button', { name: 'Enter room 2106' }).click();
  await expect(page.getByRole('button', { name: 'Skip to the room' })).toBeFocused();

  // The walk-in is time-boxed to a few seconds.
  const heading = page.getByRole('heading', { level: 1, name: 'Room 2106', exact: true });
  await expect(heading).toBeVisible({ timeout: 8_000 });
  await expect(heading).toBeFocused();

  await page.getByRole('button', { name: 'Balcony' }).click();
  await expect(page.getByRole('button', { name: 'Balcony' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status')).toHaveText('Balcony view.');

  // Nothing renders once the camera has settled (software WebGL in CI is slow, so allow time to settle).
  await page.waitForTimeout(6_000);
  const before = await frame(page);
  await page.waitForTimeout(1_500);
  expect(await frame(page)).toBe(before);

  await page.getByRole('button', { name: 'Back to the tower' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Choose your room' })).toBeFocused();
  await expect(page.getByRole('radio', { name: /Room 2106/ })).toBeChecked();
  expect(errors).toEqual([]);
});

test('skip and keyboard-only entry', async ({ page }) => {
  await page.getByRole('radio', { name: /Room 3203/ }).focus();
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Enter room 3203' }).press('Enter');
  await page.keyboard.press('Enter'); // focus is on Skip
  await expect(page.getByRole('heading', { level: 1, name: 'Room 3203', exact: true })).toBeVisible({ timeout: 3_000 });
});

test('reduced motion cuts straight into the room', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('group', { name: '3D view controls' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('radio', { name: /Room 1208/ }).check();
  await page.getByRole('button', { name: 'Enter room 1208' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Room 1208', exact: true })).toBeVisible({ timeout: 500 });
  await context.close();
});

test('simplified view keeps the journey usable without 3D', async ({ page }) => {
  await page.getByRole('button', { name: 'Simplified view' }).click();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('radio', { name: /Room 1208/ }).check();
  await page.getByRole('button', { name: 'Enter room 1208' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Room 1208', exact: true })).toBeVisible();
  await expect(page.getByText('The 3D room view isn’t showing.')).toBeVisible();
});

test('no horizontal overflow', async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
