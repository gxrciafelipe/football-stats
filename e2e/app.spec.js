// @ts-check
import { expect, test } from '@playwright/test';

/** Pretend the visitor has already closed the onboarding guide. */
async function skipOnboarding(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('action-zones:onboarding-dismissed', '1');
  });
}

const zones = (page) => page.getByRole('button', { name: /^Zone \d+:/ });

test.describe('first visit', () => {
  test('shows the onboarding guide, which can be skipped and reopened', async ({ page }) => {
    await page.goto('/');

    const guide = page.getByRole('dialog', { name: 'Pick an action' });
    await expect(guide).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('dialog', { name: 'Read the pitch' })).toBeVisible();
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Stays closed after a reload, but "How it works" brings it back
    await page.reload();
    await expect(zones(page)).toHaveCount(24);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'How it works' }).click();
    await expect(page.getByRole('dialog', { name: 'Pick an action' })).toBeVisible();
  });
});

test.describe('exploring the pitch', () => {
  test.beforeEach(async ({ page }) => {
    await skipOnboarding(page);
    await page.goto('/');
    await expect(zones(page)).toHaveCount(24);
  });

  test('loads the pitch with a demo-data notice and a heatmap legend', async ({ page }) => {
    await expect(page.getByRole('note')).toContainText('Demo data');
    await expect(
      page.getByRole('heading', { name: 'Completed passes: leader in each zone' }),
    ).toBeVisible();
    await expect(page.getByLabel(/heatmap legend/i)).toContainText('busiest');
  });

  test('switches metric, opens a zone top 5 and closes it with Esc', async ({ page }) => {
    await page.getByText('Shots', { exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Shots: leader in each zone' })).toBeVisible();

    await zones(page).nth(16).click();
    const ranking = page.getByRole('list', { name: 'Top players for shots' });
    await expect(ranking.getByRole('listitem')).toHaveCount(5);
    await expect(page.getByRole('heading', { name: /Zone 17/ })).toContainText('Attacking third');

    await page.keyboard.press('Escape');
    await expect(ranking).toHaveCount(0);
  });

  test('opens a zone from the keyboard', async ({ page }) => {
    await zones(page).first().focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('list', { name: /Top players/ }).getByRole('listitem')).toHaveCount(
      5,
    );
  });

  test('filters by team and position, then resets', async ({ page }) => {
    await page.getByLabel('Team').selectOption({ label: 'Flamengo' });
    await page.getByLabel('Position').selectOption({ label: 'Defenders' });
    await expect(page.getByRole('heading', { name: /Flamengo · Defenders/ })).toBeVisible();

    // Every zone with data is led by a Flamengo player
    const labels = await zones(page).evaluateAll((buttons) => buttons.map((b) => b.ariaLabel));
    const withData = labels.filter((label) => !label.endsWith('no data'));
    expect(withData.length).toBeGreaterThan(0);
    for (const label of withData) expect(label).toContain('Flamengo');

    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect(page.getByLabel('Team')).toHaveValue('');
    await expect(page.getByRole('heading', { name: /Flamengo/ })).toHaveCount(0);
  });

  test('keeps the round range valid', async ({ page }) => {
    await page.getByLabel('To round').selectOption('2');
    await page.getByLabel('From round').selectOption('4');
    await expect(page.getByLabel('To round')).toHaveValue('4');
    await expect(page.getByRole('heading', { name: /Round 4$/ })).toBeVisible();
  });

  test('changes the grid size', async ({ page, isMobile }) => {
    await page.getByText('6 × 3', { exact: true }).click();
    await expect(zones(page)).toHaveCount(18);

    const fine = page.getByRole('radio', { name: '12 × 8' });
    if (isMobile) {
      await expect(fine).toBeDisabled(); // too small to read on a phone
    } else {
      await page.getByText('12 × 8', { exact: true }).click();
      await expect(zones(page)).toHaveCount(96);
    }
  });

  test('has no horizontal scrolling', async ({ page }) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('error handling', () => {
  test('shows an error with a retry when the API is unreachable, then recovers', async ({
    page,
  }) => {
    await skipOnboarding(page);
    let failing = true;
    await page.route('**/api/zones?*', (route) => (failing ? route.abort() : route.continue()));

    await page.goto('/');
    await expect(page.getByRole('alert')).toContainText('Could not reach the server');

    failing = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(zones(page)).toHaveCount(24);
  });

  test('the API answers bad requests with clear JSON errors', async ({ request }) => {
    const badMetric = await request.get('/api/zones?metric=dribbles');
    expect(badMetric.status()).toBe(400);
    expect((await badMetric.json()).error.code).toBe('INVALID_METRIC');

    const badTeam = await request.get('/api/zones?metric=passes&team=nowhere');
    expect((await badTeam.json()).error.code).toBe('INVALID_FILTER');

    const badZone = await request.get('/api/zones/99/players?metric=passes');
    expect(badZone.status()).toBe(404);

    const health = await request.get('/api/health');
    expect((await health.json()).status).toBe('ok');
  });
});
