// @ts-check
import { test, expect } from '@playwright/test';

// Smoke tests for the real app. Titles are set via react-helmet / document.title
// effects, so these also guard the SEO title work from regressing. Data fetches
// may fail under placeholder Supabase creds — assert on the shell, not on data.

test('homepage renders with Drevo title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Drevo/i, { timeout: 15_000 });
});

test('Drevo DMS landing page renders with its own title', async ({ page }) => {
  await page.goto('/dms');
  // Renamed Drevo DMS and moved from /shiftos (owner, 2027-01-01); the old link forwards.
  await expect(page).toHaveTitle(/Drevo DMS/i, { timeout: 15_000 });
});

// The app opens in Malay by default (I18N-3), so the title is Banding/Perbandingan; English says Compare.
test('Compare page renders with its own title', async ({ page }) => {
  await page.goto('/compare');
  await expect(page).toHaveTitle(/Compare|Banding|Perbandingan/i, { timeout: 15_000 });
});
