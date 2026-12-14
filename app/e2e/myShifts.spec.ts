// An employee's shifts on a phone (7.4), and with no connection (7.5).
import { expect, test } from '@playwright/test'
import { example, newBusiness, phone } from './business.ts'
import { expectNothingOutside } from './narrow.ts'

test('my shifts: the next one first; with no connection, the ones the phone kept', async ({
  browser,
  baseURL,
  browserName,
}, testInfo) => {
  const business = await newBusiness(baseURL!)
  // The week example: 8.11 to 14.11.2026, employee 101 on Sunday and Monday mornings
  await business.put('inUse', { fileName: 'example_week.json', result: example('example_week'), chosenRank: null })
  const yossi = await business.activeEmployee(101)
  const context = await browser.newContext({ ...phone(testInfo), storageState: await yossi.storageState() })
  const page = await context.newPage()
  // Sunday 8.11, before the morning shift
  await page.clock.setFixedTime(new Date('2026-11-08T06:00:00+02:00'))

  await page.goto('/')
  const next = page.getByLabel('המשמרת הבאה שלך')
  await expect(next).toContainText('ראשון 8.11')
  await expect(next).toContainText('היום')
  await expect(page.getByLabel('בתקופה')).toHaveText('בתקופה: 2 משמרות · 16 שעות')
  await expectNothingOutside(page)

  // The service worker keeps the site on the phone (7.5). Playwright supports service workers in
  // Chromium only, so this part is Chrome's; Safari's own is for a real iPhone, after HTTPS.
  test.skip(browserName !== 'chromium', 'Playwright runs service workers in Chromium only')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect(next).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('אין חיבור לשרת')).toBeVisible()
  await expect(page.getByText(/אלה המשמרות שלך כפי שנראו ב־/)).toBeVisible()
  await expect(page.getByLabel('המשמרת הבאה שלך')).toContainText('ראשון 8.11')
  await context.setOffline(false)
  await page.getByRole('button', { name: 'נסה שוב' }).click()
  await expect(page.getByRole('tab', { name: 'המשמרות שלי' })).toBeVisible()

  // Signing out deletes what the phone kept
  await page.getByRole('button', { name: 'יציאה' }).click()
  await expect(page.getByRole('heading', { name: 'כניסה' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('schedule-search-offline:my-shifts'))).toBeNull()
})
