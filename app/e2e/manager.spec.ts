// The manager on a phone (7.6): every page within the screen, and the ☰ menu.
import { expect, test } from '@playwright/test'
import { example, januaryWeek, newBusiness, template } from './business.ts'
import { expectNothingOutside } from './narrow.ts'

const pages: [string, string][] = [
  ['/', 'סידור 1 מתוך 5'],
  ['/schedules', 'סידורים'],
  ['/schedules/1', 'סידור 1'],
  ['/build/period', 'בניית סידור'],
  ['/build/employees', 'בניית סידור'],
  ['/build/shifts', 'בניית סידור'],
  ['/build/availability', 'בניית סידור'],
  ['/build/rules', 'בניית סידור'],
  ['/build/run', 'בניית סידור'],
  ['/build/edit', 'בניית סידור'],
  ['/team', 'צוות'],
]

test('every page of the manager fits a phone, and ☰ goes between them', async ({ browser, baseURL }, testInfo) => {
  const business = await newBusiness(baseURL!)
  await business.put('template', template)
  await business.put(
    'draft',
    januaryWeek([
      { id: 101, name: 'Yossi' },
      { id: 102, name: 'Avi' },
    ]),
  )
  await business.put('inUse', {
    fileName: 'cafe_december.result.json',
    result: example('cafe_december'),
    chosenRank: null,
  })
  await business.employee(101)
  const page = await (await business.ownerPhone(browser, testInfo)).newPage()

  for (const [path, heading] of pages) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: heading, level: 2, exact: true })).toBeVisible()
    await expectNothingOutside(page)
  }

  // The pages are in the menu; one of them closes it
  await page.goto('/build/rules')
  await page.getByRole('button', { name: 'תפריט' }).click()
  const menu = page.getByRole('navigation', { name: 'ניווט בתפריט' })
  await menu.getByRole('link', { name: 'צוות' }).click()
  await expect(page).toHaveURL(/\/team$/)
  await expect(menu).toBeHidden()
  await expect(page.getByRole('navigation', { name: 'ניווט' })).toBeHidden()
})
