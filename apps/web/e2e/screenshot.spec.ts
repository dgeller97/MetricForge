import { expect, test } from '@playwright/test';

test('captures the polished Revenue by Region workspace', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByTestId('load-sample').click();
  await expect(page.getByRole('heading', { name: 'MetricForge e-commerce sample' })).toBeVisible({
    timeout: 60_000,
  });
  await page.getByRole('button', { name: 'Build' }).click();
  await page.getByLabel('X-axis / category').selectOption('region');
  await page.getByLabel('Y-axis / value').selectOption('revenue');
  await page.getByLabel('Sort').selectOption('desc');
  await page.getByTestId('run-query').click();
  await expect(page.getByTestId('open-inspector')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/rows ·/)).toBeVisible();
  await page.screenshot({ path: 'docs/images/visual-builder.png', fullPage: true });
});
