// A business made through the API, as the tests need it before the screens
// are looked at: the owner, the problem, the usual week, employees.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { request, type APIRequestContext, type Browser, type BrowserContext, type TestInfo } from '@playwright/test'

export const PASSWORD = 'a long enough password 7'

/**
 * The project's phone, for a context of a test's own: browser.newContext takes
 * none of the config's settings by itself, not even the site's address.
 */
export function phone(testInfo: TestInfo) {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, locale, timezoneId, baseURL } =
    testInfo.project.use
  return { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, locale, timezoneId, baseURL }
}

/** A short code of its own for every business, so runs and tests never meet */
const unique = () => Math.random().toString(36).slice(2, 8)

/** A context for the API, signed in as whoever it signs in; unsafe requests come "from the site" (6.2) */
async function api(baseURL: string): Promise<APIRequestContext> {
  return request.newContext({ baseURL, extraHTTPHeaders: { origin: baseURL } })
}

async function ok<T>(response: Awaited<ReturnType<APIRequestContext['get']>>): Promise<T> {
  if (!response.ok()) throw new Error(`${response.url()}: ${response.status()} ${await response.text()}`)
  const text = await response.text()
  return (text ? JSON.parse(text) : null) as T
}

export interface Business {
  code: string
  owner: APIRequestContext
  /** A browser context of the project's phone, signed in as the owner */
  ownerPhone(browser: Browser, testInfo: TestInfo): Promise<BrowserContext>
  /** An account for an employee of the problem: their username, and the code to activate it */
  employee(employeeId: number): Promise<{ username: string; code: string }>
  /** An employee's account, already activated: a context of the API, signed in as them */
  activeEmployee(employeeId: number): Promise<APIRequestContext>
  put(kind: 'draft' | 'template' | 'inUse', content: unknown): Promise<void>
  get<T>(kind: 'draft'): Promise<T>
}

export async function newBusiness(baseURL: string): Promise<Business> {
  const code = `e2e-${unique()}`
  const owner = await api(baseURL)
  await ok(
    await owner.post('/api/auth/register', {
      data: {
        businessName: 'Cafe',
        businessCode: code,
        displayName: 'Dana',
        email: `${code}@example.com`,
        password: PASSWORD,
      },
    }),
  )
  const versions: Record<string, number> = {}
  const business: Business = {
    code,
    owner,
    async ownerPhone(browser, testInfo) {
      return browser.newContext({ ...phone(testInfo), storageState: await owner.storageState() })
    },
    async employee(employeeId) {
      const username = String(employeeId)
      const made = await ok<{ code: string }>(
        await owner.post('/api/team/employees', { data: { username, employeeId } }),
      )
      return { username, code: made.code }
    },
    async activeEmployee(employeeId) {
      const { username, code: activation } = await business.employee(employeeId)
      const them = await api(baseURL)
      await ok(
        await them.post('/api/auth/activate', {
          data: {
            businessCode: code,
            username,
            code: activation,
            displayName: `Employee ${employeeId}`,
            password: PASSWORD,
          },
        }),
      )
      return them
    },
    async put(kind, content) {
      const saved = await ok<{ version: number }>(
        await owner.put(`/api/documents/${kind}`, { data: { content, version: versions[kind] ?? 0 } }),
      )
      versions[kind] = saved.version
    },
    async get<T>(kind: 'draft') {
      return (await ok<{ content: T }>(await owner.get(`/api/documents/${kind}`))).content
    },
  }
  return business
}

/** A result the engine wrote, from the contract's examples (D65) */
export function example(name: 'example_week' | 'cafe_december'): unknown {
  // The tests run from app/ (npm run e2e), next to contract/
  return JSON.parse(readFileSync(resolve('..', 'contract', 'examples', `${name}.result.json`), 'utf8'))
}

/** The usual week of the tests: an opening and a closing every day but Saturday */
export const template = {
  days: Array.from({ length: 7 }, (_, day) =>
    day === 6
      ? []
      : [
          { code: 'M', name: 'פתיחה', time: '07:00-15:00', min: 1, wanted: 1 },
          { code: 'E', name: 'סגירה', time: '15:00-23:00', min: 1, wanted: 1 },
        ],
  ),
}

/** A problem for one week of January 2027 (Sunday 3.1 to Saturday 9.1), its shifts made from the usual week */
export function januaryWeek(employees: { id: number; name: string }[]) {
  const period = { start: '2027-01-03', end: '2027-01-09' }
  const shifts = []
  for (let d = 3; d <= 9; d++) {
    const date = `2027-01-0${d}`
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
    for (const s of template.days[weekday]) {
      shifts.push({ id: `010${d}-${s.code}`, date, time: s.time, min: s.min, wanted: s.wanted })
    }
  }
  return { draft: { period, employees, shifts }, fileName: null }
}
