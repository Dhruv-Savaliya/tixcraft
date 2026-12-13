import { expect, test } from '@playwright/test';

test.describe('Tixcraft home', () => {
  test('renders foundation shell and live backend connectivity at desktop and mobile widths', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: /don't just watch/i })).toBeVisible();
    await expect(page.getByText('Engineered for experiences.').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: /frequently asked questions/i })).toBeVisible();

    await page.goto('/status');
    await expect(page.getByText('API Online')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('"status": "ok"').first()).toBeVisible();
    await page.goto('/');

    await page.setViewportSize({ width: 320, height: 640 });
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
