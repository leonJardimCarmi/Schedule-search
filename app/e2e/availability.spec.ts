// The round of availability from start to end, on phones (A25, steps 7.1 to 7.3):
// the manager opens it, an employee signs in for the first time and sends what
// they can, and the manager puts it into the problem.
import { expect, test } from '@playwright/test'
import { januaryWeek, newBusiness, PASSWORD, phone, template } from './business.ts'
import { expectNothingOutside } from './narrow.ts'

test('a round: opened, sent from a phone, put into the problem', async ({ browser, baseURL }, testInfo) => {
  const business = await newBusiness(baseURL!)
  await business.put('template', template)
  await business.put(
    'draft',
    januaryWeek([
      { id: 101, name: 'Yossi' },
      { id: 102, name: 'Avi' },
    ]),
  )
  const { username, code } = await business.employee(101)

  // The manager opens the round, from the availability tab
  const managerContext = await business.ownerPhone(browser, testInfo)
  const manager = await managerContext.newPage()
  await manager.goto('/build/availability')
  await expect(manager.getByText(/פתיחת הגשה לתקופה של הבעיה, 3.1 – 9.1: 12 משמרות/)).toBeVisible()
  await manager.getByRole('button', { name: 'פתח הגשה' }).click()
  await expect(manager.getByText(/ההגשה לתקופה 3.1 – 9.1 פתוחה/)).toBeVisible()

  // The employee's first sign-in, with the code the manager gave them
  const employeeContext = await browser.newContext(phone(testInfo))
  const employee = await employeeContext.newPage()
  await employee.goto('/activate')
  await employee.getByLabel('קוד העסק').fill(business.code)
  await employee.getByLabel('שם משתמש').fill(username)
  await employee.getByLabel('הקוד מהמנהל').fill(code)
  await employee.getByLabel('השם שלך').fill('Yossi C')
  await employee.getByLabel('סיסמה חדשה').fill(PASSWORD)
  await employee.getByRole('button', { name: 'כניסה' }).click()

  // A round waiting for them opens on its own tab: a table of the week
  await expect(employee.getByRole('tab', { name: /הזמינות שלי/, selected: true })).toBeVisible()
  await expect(employee.getByRole('table', { name: 'השבוע 3.1–9.1' })).toBeVisible()
  await expectNothingOutside(employee)
  const opening = employee.getByRole('button', { name: /^ראשון 3.1, פתיחה 07:00-15:00: / })
  await opening.click()
  await opening.click()
  await expect(opening).toHaveAccessibleName(/: מעדיף$/)
  await employee.getByRole('button', { name: /^ראשון 3.1, סגירה 15:00-23:00: / }).click()
  await employee.getByLabel('מוכן לכפולה, ראשון 3.1').check()
  await employee.getByRole('button', { name: 'שעות, שלישי 5.1' }).click()
  await employee.getByRole('button', { name: 'הוסף שעות' }).click()
  await employee.getByLabel('מ־, שעות 1, שלישי 5.1').fill('12:00')
  await employee.getByLabel('עד, שעות 1, שלישי 5.1').fill('15:30')
  await employee.getByRole('button', { name: 'שלח למנהל' }).click()
  await expect(employee.getByText('✓ שלחת. המנהל רואה את הזמינות שלך.')).toBeVisible()

  // The manager sees it, and puts it into the problem
  await manager.reload()
  await expect(manager.getByText(/הגישו 1 מתוך 2/)).toBeVisible()
  await manager.getByRole('button', { name: 'הכנס את ההגשות לבעיה' }).click()
  await manager.getByRole('button', { name: 'כן, להכניס' }).click()
  await expect(manager.getByText(/הוכנסו ההגשות של עובד אחד/)).toBeVisible()
  await expect
    .poll(async () => {
      const { draft } = await business.get<{ draft: { employees: { id: number; availability?: unknown[] }[] } }>(
        'draft',
      )
      return draft.employees.find((e) => e.id === 101)?.availability
    })
    .toEqual([
      { date: '2027-01-03', time: '07:00-15:00', type: 'preferred', double: true },
      { date: '2027-01-03', time: '15:00-23:00', type: 'available', double: true },
      { date: '2027-01-05', time: '12:00-15:30', type: 'available' },
    ])
})
