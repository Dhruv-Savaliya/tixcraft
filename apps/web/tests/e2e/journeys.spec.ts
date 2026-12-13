import { expect, test, type Browser, type Page } from '@playwright/test';

const PASSWORD = 'Journey-pass-123';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;
const runId = Date.now().toString(36);

async function register(page: Page, email: string) {
  await page.goto('/register');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/check-inbox/);
}

async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/events$/);
}

async function newSignedInPage(browser: Browser, email: string, password?: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await logIn(page, email, password);
  return page;
}

async function searchByName(page: Page, name: string) {
  await page.goto('/events');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Search' }).click();
}

test.describe('Customer access and sessions', () => {
  const email = `journey-${runId}@example.com`;

  test('guards pages, registers, logs in, survives a reload and logs out', async ({ page }) => {
    await test.step('visitors can browse public events but protected pages send them to log in', async () => {
      await page.goto('/events');
      await expect(page.getByRole('heading', { level: 1, name: 'Upcoming events' })).toBeVisible();
      await expect(page.getByText(/browsing as a guest/i)).toBeVisible();
      await page.goto('/bookings');
      await expect(page).toHaveURL(/\/login/);
    });

    await test.step('register then log in', async () => {
      await register(page, email);
      await logIn(page, email);
      await expect(page.getByRole('heading', { level: 1, name: 'Upcoming events' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
    });

    await test.step('the session survives a reload through the refresh cookie', async () => {
      await page.reload();
      await expect(page.getByRole('heading', { level: 1, name: 'Upcoming events' })).toBeVisible();
      await expect(page.getByText(email)).toBeVisible();
    });

    await test.step('customers are denied the admin page', async () => {
      await page.goto('/admin/events');
      await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
    });

    await test.step('log out ends the session, even after a reload', async () => {
      await page.goto('/events');
      await page.getByRole('button', { name: 'Log out' }).click();
      await expect(page).toHaveURL(/\/login/);
      await page.goto('/bookings');
      await expect(page).toHaveURL(/\/login/);
    });
  });

  test('a duplicate registration and a wrong password show the API error', async ({ page }) => {
    const dup = `dup-${runId}@example.com`;
    await register(page, dup);

    await page.goto('/register');
    await page.getByLabel('Email').fill(dup);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.locator('form [role="alert"]')).toContainText(/already exists/i);

    await page.goto('/login');
    await page.getByLabel('Email').fill(dup);
    await page.getByLabel('Password').fill('not-the-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.locator('form [role="alert"]')).toContainText('Invalid email or password');
  });

  test('pages fit a 320px phone without horizontal scrolling', async ({ page }) => {
    const email320 = `narrow-${runId}@example.com`;
    await register(page, email320);
    await logIn(page, email320);
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of ['/', '/events', '/bookings', '/login']) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `${path} overflows at 320px`).toBe(false);
    }
  });
});

test.describe('Booking lifecycle (customer + admin)', () => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD');
  test.setTimeout(120_000);

  test('admin lists an event, a customer books, cancels and sells out, admin removes it', async ({
    browser,
    page,
  }) => {
    const eventName = `Journey Gala ${runId}`;
    const code = `JRN-${runId}`.toUpperCase();
    const customerEmail = `buyer-${runId}@example.com`;

    const admin = await newSignedInPage(browser, ADMIN_EMAIL!, ADMIN_PASSWORD!);

    await test.step('admin creates an event with 3 seats at ₹500', async () => {
      await admin.goto('/admin/events');
      await admin.getByRole('button', { name: 'New event' }).click();
      const dialog = admin.getByRole('dialog');
      await dialog.getByLabel('Event code').fill(code);
      await dialog.getByLabel('Name', { exact: true }).fill(eventName);
      await dialog.getByLabel('Venue').fill('Ahmedabad');
      await dialog.getByLabel('Category').fill('Conference');
      await dialog.getByLabel('Starts at (IST)').fill('2098-06-15T10:00');
      await dialog.getByLabel('Price (₹)').fill('500');
      await dialog.getByLabel('Initial seats').fill('3');
      await dialog.getByRole('button', { name: 'Save event' }).click();
      await expect(admin.getByRole('row', { name: new RegExp(eventName) })).toBeVisible();
    });

    await test.step('a duplicate event code is rejected inline', async () => {
      await admin.getByRole('button', { name: 'New event' }).click();
      const dialog = admin.getByRole('dialog');
      await dialog.getByLabel('Event code').fill(code.toLowerCase());
      await dialog.getByLabel('Name', { exact: true }).fill('Other');
      await dialog.getByLabel('Venue').fill('Surat');
      await dialog.getByLabel('Category').fill('music');
      await dialog.getByLabel('Starts at (IST)').fill('2098-07-15T10:00');
      await dialog.getByLabel('Price (₹)').fill('100');
      await dialog.getByLabel('Initial seats').fill('1');
      await dialog.getByRole('button', { name: 'Save event' }).click();
      await expect(dialog.getByRole('alert')).toContainText(/already exists/i);
      await dialog.getByRole('button', { name: 'Cancel' }).click();
    });

    await register(page, customerEmail);
    await logIn(page, customerEmail);

    await test.step('customer finds the event and cannot request more seats than exist', async () => {
      await searchByName(page, eventName);
      await expect(page.getByText('3 seats left')).toBeVisible();
      await page.getByRole('button', { name: `Book ${eventName}` }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Tickets').fill('4');
      await dialog.getByRole('button', { name: 'Confirm booking' }).click();
      await expect(dialog).toContainText('between 1 and 3');
      await dialog.getByRole('button', { name: 'Close' }).click();
    });

    await test.step('customer books 2 tickets: total is exact and stock drops', async () => {
      await page.getByRole('button', { name: `Book ${eventName}` }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Tickets').fill('2');
      await expect(dialog.getByText('₹1,000.00')).toBeVisible();
      await dialog.getByRole('button', { name: 'Confirm booking' }).click();
      await expect(page.getByRole('status')).toContainText('2 tickets for ₹1,000.00');
      await expect(page.getByText('1 seat left')).toBeVisible();
    });

    await test.step('the booking shows in My bookings, then cancelling returns the seats', async () => {
      await page.getByRole('link', { name: 'My bookings' }).click();
      const item = page.getByRole('listitem').filter({ hasText: eventName });
      await expect(item).toContainText('Confirmed');
      await expect(item).toContainText('2 tickets');
      await item.getByRole('button', { name: 'Cancel booking' }).click();
      await item.getByRole('button', { name: 'Yes, cancel' }).click();
      await expect(item).toContainText('Cancelled');
      await expect(item.getByRole('button', { name: /cancel booking|calendar/i })).toHaveCount(0);

      await searchByName(page, eventName);
      await expect(page.getByText('3 seats left')).toBeVisible();
    });

    await test.step('booking every seat sells the event out', async () => {
      await page.getByRole('button', { name: `Book ${eventName}` }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Tickets').fill('3');
      await dialog.getByRole('button', { name: 'Confirm booking' }).click();
      await expect(page.getByRole('status')).toContainText('3 tickets');
      await expect(page.getByRole('button', { name: 'Sold out' })).toBeDisabled();
    });

    await test.step('admin sees it sold out, adds seats, then removes the event', async () => {
      await admin.goto('/admin/events');
      await expect(admin.getByRole('region', { name: /overview/i })).toContainText('Revenue');
      const row = admin.getByRole('row', { name: new RegExp(eventName) });
      await expect(row).toContainText('Sold out');
      await row.getByRole('button', { name: 'Add seats' }).click();
      await admin.getByLabel('Seats to add').fill('2');
      await admin.getByRole('dialog').getByRole('button', { name: 'Add seats' }).click();
      await expect(admin.getByRole('row', { name: new RegExp(eventName) })).toContainText('2');

      await admin.getByRole('button', { name: `Delete ${eventName}` }).click();
      await admin.getByRole('button', { name: 'Confirm delete' }).click();
      await expect(admin.getByRole('row', { name: new RegExp(eventName) })).toHaveCount(0);
    });

    await test.step('the deleted event leaves discovery but the booking history stays', async () => {
      await searchByName(page, eventName);
      await expect(page.getByText('No events found')).toBeVisible();
      await page.getByRole('link', { name: 'My bookings' }).click();
      await expect(page.getByRole('listitem').filter({ hasText: eventName })).toHaveCount(2);
    });

    await test.step('the status filter asks the server, and the ticket shows the booking reference', async () => {
      const mine = () => page.getByRole('listitem').filter({ hasText: eventName });
      await page.getByRole('radio', { name: 'Cancelled' }).click();
      await expect(mine()).toHaveCount(1);
      await expect(mine()).toContainText('Cancelled');
      await page.getByRole('radio', { name: 'Confirmed' }).click();
      await expect(mine()).toHaveCount(1);
      await expect(mine()).toContainText('3 tickets');

      await mine().getByRole('button', { name: 'View ticket' }).click();
      const ticket = page.getByRole('dialog', { name: /ticket/i });
      await expect(ticket).toContainText(eventName);
      await expect(ticket).toContainText(
        /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
      );
      await page.keyboard.press('Escape');
      await expect(ticket).toHaveCount(0);
    });
  });
});

test.describe('Account settings', () => {
  const email = `account-${runId}@example.com`;
  const NEW_PASSWORD = 'Changed-pass-456';

  test('name is saved, password change signs other devices out and the new password works', async ({
    page,
    browser,
  }) => {
    await register(page, email);
    await logIn(page, email);
    const otherDevice = await newSignedInPage(browser, email);

    await test.step('save a display name and keep it across a reload', async () => {
      await page.getByRole('link', { name: 'Account', exact: true }).click();
      await page.getByLabel('Display name').fill('Journey Tester');
      await page.getByRole('button', { name: 'Save name' }).click();
      await expect(page.getByText('Name saved.')).toBeVisible();
      await page.reload();
      await expect(page.getByLabel('Display name')).toHaveValue('Journey Tester');
    });

    await test.step('a wrong current password is explained and nothing changes', async () => {
      await page.getByLabel('Current password').fill('not-my-password');
      await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
      await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
      await page.getByRole('button', { name: 'Change password' }).click();
      await expect(page.locator('form [role="alert"]')).toContainText(
        'Current password is incorrect',
      );
      await expect(page.getByLabel('Display name')).toBeVisible();
    });

    await test.step('the right current password changes it and keeps this device signed in', async () => {
      await page.getByLabel('Current password').fill(PASSWORD);
      await page.getByRole('button', { name: 'Change password' }).click();
      await expect(page.getByText(/password updated/i)).toBeVisible();
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
    });

    await test.step('the other device is signed out, the old password fails and the new one works', async () => {
      await otherDevice.goto('/bookings');
      await expect(otherDevice).toHaveURL(/\/login/);

      await logIn(otherDevice, email, NEW_PASSWORD);
      await otherDevice.getByRole('button', { name: 'Log out' }).click();
      await expect(otherDevice).toHaveURL(/\/login/);
      await otherDevice.getByLabel('Email').fill(email);
      await otherDevice.getByLabel('Password').fill(PASSWORD);
      await otherDevice.getByRole('button', { name: 'Log in' }).click();
      await expect(otherDevice.locator('form [role="alert"]')).toContainText(
        'Invalid email or password',
      );
    });
  });
});
