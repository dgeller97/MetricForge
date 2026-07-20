import { expect, test } from '@playwright/test';

test('loads sample, profiles data, builds a chart, and inspects SQL', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('load-sample').click();
  await expect(page.getByRole('heading', { name: 'MetricForge e-commerce sample' })).toBeVisible({
    timeout: 45_000,
  });
  await expect(page.getByText('13,570', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Build' }).click();
  await page.getByLabel('X-axis / category').selectOption('region');
  await page.getByLabel('Y-axis / value').selectOption('revenue');
  await page.getByTestId('run-query').click();
  await expect(page.getByTestId('open-inspector')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('open-inspector').click();
  await expect(page.getByTestId('generated-sql')).toContainText('SUM("revenue")');
  await expect(page.getByText('DuckDB SQL dialect · values are bound separately')).toBeVisible();
});

test('warns when summing repeated order totals', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('load-sample').click();
  await expect(page.getByRole('heading', { name: 'MetricForge e-commerce sample' })).toBeVisible({
    timeout: 45_000,
  });
  await page.getByRole('button', { name: 'Build' }).click();
  await page.getByLabel('X-axis / category').selectOption('region');
  await page.getByLabel('Y-axis / value').selectOption('order_total');
  await page.getByTestId('run-query').click();
  await expect(page.getByText(/1 warning/)).toBeVisible();
  await page.getByTestId('open-inspector').click();
  await expect(page.getByText('Possible repeated order total')).toBeVisible();
});

test('offers real dataset values in the equals-filter dropdown', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('load-sample').click();
  await expect(page.getByRole('heading', { name: 'MetricForge e-commerce sample' })).toBeVisible({
    timeout: 45_000,
  });
  await page.getByRole('button', { name: 'Build' }).click();
  await page.getByLabel('X-axis / category').selectOption('region');
  await page.getByLabel('Y-axis / value').selectOption('revenue');
  await page.getByLabel('Filter field').selectOption('region');

  const equalsValue = page.getByLabel('Filter equals value');
  await expect(equalsValue).toContainText('Northeast');
  await equalsValue.selectOption({ label: 'Northeast' });
  await page.getByTestId('add-filter').click();
  await page.getByTestId('run-query').click();
  await expect(page.getByTestId('open-inspector')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('open-inspector').click();
  await expect(page.getByTestId('generated-sql')).toContainText('WHERE "region" = ?');
  await expect(page.getByTestId('bound-parameters')).toContainText('Northeast');
});
