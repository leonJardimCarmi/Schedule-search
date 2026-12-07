import { describe, expect, it } from 'vitest'
import { draftIssues, schemaIssues, tabOfPath } from './checkDraft.ts'
import type { Draft } from './draft.ts'
import { setRule } from './rules.ts'

const good: Draft = {
  period: { start: '2026-12-06', end: '2026-12-07' },
  employees: [{ id: 101, name: 'Dana', availability: [{ date: '2026-12-06', type: 'available' }] }],
  shifts: [{ id: '1206-M', date: '2026-12-06', time: '07:00-15:00', min: 1, wanted: 1 }],
}

const texts = (draft: Draft) => draftIssues(draft).map((i) => `${i.severity} ${i.tab}: ${i.text}`)

describe('the check before a search', () => {
  it('a good problem has no issues', () => {
    expect(draftIssues(good)).toEqual([])
  })

  it('a new problem: no employees and no shifts', () => {
    expect(texts({ ...good, employees: [], shifts: [] })).toEqual(['error employees: אין עובדים', 'error shifts: אין משמרות'])
  })

  it('each tab checks: errors stop the search, and the field to fix is named', () => {
    const bad: Draft = {
      period: { start: '2026-12-08', end: '2026-12-07' },
      employees: [
        { id: 101, name: '', minShifts: 4, maxShifts: 2 },
        { id: 101, name: 'Avi', availability: [{ date: '2026-11-30', type: 'available' }] },
      ],
      shifts: [
        { id: '1206-M', date: '2026-12-06', time: '07:00-31:00', min: 2, wanted: 1 },
        { id: '1206-M', date: '2026-12-06', time: '07:00-15:00', min: 1, wanted: 1 },
      ],
    }
    expect(texts(bad)).toEqual([
      'error period: התקופה לא תקינה: היום האחרון לפני הראשון, או תאריך חסר',
      'error employees: לעובד 101 אין שם',
      'error employees: עובד 101: המינימום גדול מהמקסימום',
      'error employees: המספר 101 כפול',
      'error shifts: 1206-M: שעות לא תקינות',
      'error shifts: 1206-M: הרצוי קטן מהמינימום',
      'error shifts: המשמרת 1206-M מופיעה פעמיים',
      'error shifts: 2 משמרות מחוץ לתקופה',
      'warning availability: 1 שורות זמינות מחוץ לתקופה (המנוע מתעלם מהן)',
    ])
    expect(draftIssues(bad)[1].field).toBe('שם, עובד 101')
  })

  it('warnings: a name twice, an employee with no day to work, a trip longer than the days in a row', () => {
    const draft = setRule(
      setRule({ ...good, employees: [...good.employees, { id: 102, name: 'Dana' }] }, 'maxConsecutiveDays', 5),
      'tripMaxDays',
      7,
    )
    expect(texts(draft)).toEqual([
      'warning employees: Dana: יש עוד עובד בשם הזה',
      'warning employees: Dana: יש עוד עובד בשם הזה',
      'warning availability: בלי אף יום זמין, ולא ישובצו: Dana',
      'warning rules: הגעה, לכל היותר: ארוך מהמקסימום של ימים ברצף, שגובר',
    ])
  })

  it('a rule that does not fit is an error, with its field', () => {
    expect(draftIssues(setRule(good, 'maxDoubleHours', 8))).toEqual([
      {
        severity: 'error',
        tab: 'rules',
        text: 'כפולה, לכל היותר: קצר מהגבול שבו רצף נחשב כפולה',
        field: 'כפולה, לכל היותר',
      },
    ])
  })
})

describe('shifts too long for the double rules (D16)', () => {
  const day: Draft = {
    ...good,
    shifts: [
      { id: '0106-A', date: '2026-12-06', time: '13:00-13:00', min: 1, wanted: 1 },
      { id: '0106-B', date: '2026-12-06', time: '07:00-19:00', min: 1, wanted: 1 },
    ],
  }

  it('longer than the longest double: nobody can work them (the case of the medics file, with 1 hour)', () => {
    const issues = draftIssues(setRule(setRule(day, 'doubleAboveHours', 1), 'maxDoubleHours', 1))
    expect(issues).toEqual([
      {
        severity: 'warning',
        tab: 'rules',
        text: '2 משמרות ארוכות מ"כפולה, לכל היותר" (1 שעות), ולכן אף עובד לא יוכל לעבוד בהן (למשל 0106-A 13:00-13:00, 0106-B 07:00-19:00)',
        field: 'כפולה, לכל היותר',
      },
    ])
  })

  it('longer than a double starts, with no approved double: every assignment needs one', () => {
    // The defaults: a double above 10 hours, up to 16. The 12-hour shift is a double, the 24-hour one too long.
    expect(draftIssues(day).map((i) => i.text)).toEqual([
      'משמרת אחת ארוכה מ"כפולה, לכל היותר" (16 שעות), ולכן אף עובד לא יוכל לעבוד בה (למשל 0106-A 13:00-13:00)',
      'משמרת אחת ארוכה מ"רצף ארוך מזה הוא כפולה" (10 שעות), ולכן כל שיבוץ בה הוא כפולה, ואף עובד לא אישר כפולה בזמינות (למשל 0106-B 07:00-19:00)',
    ])
    // An approved double takes the second one away
    const approved = { ...day, employees: [{ ...good.employees[0], availability: [{ date: '2026-12-06', type: 'available' as const, double: true }] }] }
    expect(draftIssues(approved)).toHaveLength(1)
  })
})

describe('the schema, as the safety net', () => {
  it('each place goes to its tab', () => {
    expect(tabOfPath('/employees/2/availability/0/time')).toBe('availability')
    expect(tabOfPath('/employees/2/name')).toBe('employees')
    expect(tabOfPath('/shifts/0/id')).toBe('shifts')
    expect(tabOfPath('/weights/fairness')).toBe('rules')
    expect(tabOfPath('/period/start')).toBe('period')
  })

  it('said only when the tabs found no error (then they explain it better)', () => {
    const errors = [{ path: '/shifts/0/role', message: 'must NOT have fewer than 1 characters' }]
    expect(schemaIssues(errors, 0)).toEqual([
      { severity: 'error', tab: 'shifts', text: 'לא תואם לחוזה: /shifts/0/role: must NOT have fewer than 1 characters' },
    ])
    expect(schemaIssues(errors, 2)).toEqual([])
  })
})

describe('the problems the engine already solves', () => {
  // Every problem in data/ (not data/private/), read by Vite, except the one that is wrong on purpose
  const files = Object.entries(
    import.meta.glob<Draft>('../../../../data/*.json', { eager: true, import: 'default' }),
  ).filter(([path]) => !path.endsWith('bad_example.json'))

  it('there are problems to check', () => {
    expect(files.length).toBeGreaterThan(3)
  })

  it.each(files)('%s has no error: the check does not stop what the engine accepts', (_path, draft) => {
    expect(draftIssues(draft).filter((i) => i.severity === 'error')).toEqual([])
  })
})
