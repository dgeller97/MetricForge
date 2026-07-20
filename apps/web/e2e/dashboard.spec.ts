import { expect, test, type Page } from '@playwright/test';

async function buildRevenueByRegion(page: Page) {
  await page.goto('/');
  await page.getByTestId('load-sample').click();
  await expect(page.getByRole('heading', { name: 'MetricForge e-commerce sample' })).toBeVisible({
    timeout: 45_000,
  });
  await page.getByRole('button', { name: 'Build' }).click();
  await page.getByLabel('X-axis / category').selectOption('region');
  await page.getByLabel('Y-axis / value').selectOption('revenue');
  await page.getByTestId('run-query').click();
  await expect(page.getByTestId('open-inspector')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('add-to-dashboard').click();
  await expect(page.getByTestId('dashboard-view')).toBeVisible();
  await expect(page.getByTestId('dashboard-tile-visual')).toHaveCount(1);
}

test('cross-filters peer visuals, resets interactions, and survives reload', async ({ page }) => {
  await buildRevenueByRegion(page);

  const firstTile = page.getByTestId('dashboard-tile-visual').first();
  await firstTile.getByRole('button', { name: /duplicate/i }).click();
  await expect(page.getByTestId('dashboard-tile-visual')).toHaveCount(2);

  const firstCanvas = firstTile.locator('canvas');
  await expect(firstCanvas).toBeVisible({ timeout: 20_000 });
  await firstCanvas.click({ position: { x: 80, y: 240 } });
  await expect(page.getByTestId('interaction-filters')).toContainText('Region =');

  const peerTile = page.getByTestId('dashboard-tile-visual').nth(1);
  await expect(peerTile.getByText('1 rows')).toBeVisible({ timeout: 20_000 });
  await peerTile.getByRole('button', { name: 'Inspect' }).click();
  await expect(page.getByTestId('generated-sql')).toContainText('WHERE "region" = ?');
  await page.getByRole('button', { name: 'Close calculation inspector' }).click();

  await firstCanvas.click({ position: { x: 80, y: 240 } });
  await expect(page.getByTestId('interaction-filters')).toHaveCount(0);
  await expect(peerTile.getByText('7 rows')).toBeVisible({ timeout: 20_000 });

  await firstCanvas.click({ position: { x: 80, y: 240 } });
  await expect(page.getByTestId('interaction-filters')).toContainText('Region =');
  await page.getByTestId('reset-interactions').click();
  await expect(page.getByTestId('interaction-filters')).toHaveCount(0);
  await expect(peerTile.getByText('7 rows')).toBeVisible({ timeout: 20_000 });

  await page.getByTestId('save-dashboard').click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('dashboard-view')).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId('dashboard-tile-visual')).toHaveCount(2);
});

test('manages text tiles, visual titles, and presentation mode', async ({ page }) => {
  await buildRevenueByRegion(page);

  await page.getByRole('button', { name: 'Text tile' }).click();
  const textDialog = page.getByRole('dialog', { name: 'Add a text tile' });
  await textDialog.getByRole('textbox', { name: 'Title' }).fill('Revenue definition');
  await textDialog
    .getByRole('textbox', { name: 'Text' })
    .fill('Revenue is summed from trusted order-line records.');
  await textDialog.getByRole('button', { name: 'Save text tile' }).click();
  await expect(page.getByRole('heading', { name: 'Revenue definition' })).toBeVisible();

  await page.getByRole('button', { name: /rename revenue by region/i }).click();
  await page.getByLabel('Tile title').fill('Regional revenue');
  await page.getByRole('button', { name: 'Rename' }).click();
  await expect(page.getByRole('heading', { name: 'Regional revenue' })).toBeVisible();

  await page.getByRole('button', { name: 'Present' }).click();
  await expect(page.getByRole('button', { name: 'Exit presentation' })).toBeVisible();
  await expect(page.getByRole('button', { name: /delete regional revenue/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Exit presentation' }).click();
  await expect(page.getByRole('button', { name: /delete regional revenue/i })).toBeVisible();
});

test('snaps tiles when dragged and resizes charts without internal scrolling', async ({ page }) => {
  await buildRevenueByRegion(page);

  const firstTile = page.getByTestId('dashboard-tile-visual').first();
  await firstTile.getByRole('button', { name: /duplicate/i }).click();
  await expect(page.getByTestId('dashboard-tile-visual')).toHaveCount(2);
  await expect(firstTile.locator('canvas')).toBeVisible({ timeout: 20_000 });

  const chartFrame = firstTile.getByTestId('dashboard-chart-frame');
  const initialOverflow = await chartFrame.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: window.getComputedStyle(element).overflowY,
  }));
  expect(initialOverflow.overflowY).toBe('hidden');
  expect(initialOverflow.scrollHeight).toBeLessThanOrEqual(initialOverflow.clientHeight + 8);

  const resizeHandle = firstTile.locator('.react-resizable-handle-se');
  const resizeBox = await resizeHandle.boundingBox();
  const tileBeforeResize = await firstTile.boundingBox();
  if (!resizeBox || !tileBeforeResize) throw new Error('Resize controls were not measurable.');
  await page.mouse.move(resizeBox.x + resizeBox.width / 2, resizeBox.y + resizeBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(resizeBox.x + 150, resizeBox.y + 85, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () => (await firstTile.boundingBox())?.height ?? 0)
    .toBeGreaterThan(tileBeforeResize.height + 40);
  const tileAfterResize = await firstTile.boundingBox();
  if (!tileAfterResize) throw new Error('Resized tile was not measurable.');

  const visualTiles = page.getByTestId('dashboard-tile-visual');
  const secondTile = visualTiles.nth(1);
  const dragHandle = firstTile.getByTestId('dashboard-drag-handle');
  await dragHandle.scrollIntoViewIfNeeded();
  const firstBeforeDrag = await firstTile.boundingBox();
  const secondBeforeDrag = await secondTile.boundingBox();
  const dragBox = await dragHandle.boundingBox();
  if (!dragBox) throw new Error('Drag handle was not measurable.');
  await page.mouse.move(dragBox.x + 80, dragBox.y + dragBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(dragBox.x + 430, dragBox.y + 240, { steps: 12 });
  await page.mouse.up();
  const firstAfterDrag = await firstTile.boundingBox();
  const secondAfterDrag = await secondTile.boundingBox();
  if (!firstBeforeDrag || !secondBeforeDrag || !firstAfterDrag || !secondAfterDrag)
    throw new Error('Dragged tile positions were not measurable.');
  const positionsChanged =
    Math.abs(firstAfterDrag.x - firstBeforeDrag.x) > 20 ||
    Math.abs(firstAfterDrag.y - firstBeforeDrag.y) > 20 ||
    Math.abs(secondAfterDrag.x - secondBeforeDrag.x) > 20 ||
    Math.abs(secondAfterDrag.y - secondBeforeDrag.y) > 20;
  expect(positionsChanged).toBe(true);

  const finalOverflow = await chartFrame.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: window.getComputedStyle(element).overflowY,
  }));
  expect(finalOverflow.overflowY).toBe('hidden');
  expect(finalOverflow.scrollHeight).toBeLessThanOrEqual(finalOverflow.clientHeight + 8);
  await expect(page.getByTestId('layout-help')).toContainText('snap to the 12-column grid');
});
