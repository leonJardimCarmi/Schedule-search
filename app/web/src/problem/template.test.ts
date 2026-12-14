import { checkProblem } from '@schedule-search/shared/problem'
import { describe, expect, it } from 'vitest'
import month from '../../../../data/month_15x90.json'
import {
  datesOf,
  emptyTemplate,
  isTemplateShaped,
  shiftsFromTemplate,
  templateIsValid,
  templateShiftProblems,
  threeShiftsTemplate,
  weekday,
  type TemplateShift,
  type WeekTemplate,
} from './template.ts'

describe('the days of a period', () => {
  it('the day of the week: 0 is Sunday', () => {
    expect(weekday('2026-12-06')).toBe(0)
    expect(weekday('2026-12-12')).toBe(6)
  })

  it('every date, across a month, a year, and the change to summer time', () => {
    expect(datesOf({ start: '2026-12-30', end: '2027-01-02' })).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ])
    expect(datesOf({ start: '2027-03-01', end: '2027-03-31' })).toHaveLength(31)
    expect(datesOf({ start: '2027-01-02', end: '2027-01-01' })).toEqual([])
  })
})

describe('the shifts made from the week template', () => {
  it('each date gets the shifts of its day of the week, with ids as in the engine examples', () => {
    const template = emptyTemplate()
    template.days[0] = [{ code: 'M', time: '07:00-15:00', min: 1, wanted: 2 }]
    template.days[1] = [
      { code: 'M', time: '07:00-15:00', min: 1, wanted: 1 },
      { code: 'N', time: '23:00-07:00', min: 1, wanted: 1, role: 'guard' },
    ]
    expect(shiftsFromTemplate({ start: '2026-12-06', end: '2026-12-08' }, template)).toStrictEqual([
      { id: '1206-M', date: '2026-12-06', time: '07:00-15:00', min: 1, wanted: 2 },
      { id: '1207-M', date: '2026-12-07', time: '07:00-15:00', min: 1, wanted: 1 },
      { id: '1207-N', date: '2026-12-07', time: '23:00-07:00', min: 1, wanted: 1, role: 'guard' },
    ])
  })

  it('the month example (data/month_15x90.json) is a usual week: its first week, made into a month, is the file', () => {
    // The template, read from the file's first seven days
    const template = emptyTemplate()
    for (const date of datesOf({ start: month.period.start, end: datesOf(month.period)[6] })) {
      template.days[weekday(date)] = month.shifts
        .filter((s) => s.date === date)
        .map(({ id, time, min, wanted, ...rest }): TemplateShift => ({
          code: id.slice(5),
          time,
          min,
          wanted,
          ...('role' in rest && { role: rest.role as string }),
        }))
    }
    expect(shiftsFromTemplate(month.period, template)).toEqual(month.shifts)
  })

  it('a problem with them passes the contract', () => {
    const shifts = shiftsFromTemplate({ start: '2027-01-01', end: '2027-01-31' }, threeShiftsTemplate())
    expect(shifts).toHaveLength(93)
    const problem = { period: { start: '2027-01-01', end: '2027-01-31' }, employees: [{ id: 101, name: 'Dana' }], shifts }
    expect(checkProblem(problem)).toMatchObject({ ok: true })
  })
})

describe('what is wrong with a shift of the template', () => {
  const ok: TemplateShift = { code: 'M', time: '07:00-15:00', min: 1, wanted: 2 }
  const problems = (shift: Partial<TemplateShift>, day: TemplateShift[] = []) =>
    templateShiftProblems({ ...ok, ...shift }, day)

  it('a good one has none', () => {
    expect(problems({})).toEqual({})
    expect(problems({ time: '23:00-07:00' })).toEqual({}) // past midnight
  })

  it('the code: missing, not English letters or digits, or twice in a day', () => {
    expect(problems({ code: ' ' })).toEqual({ code: 'חסר קוד' })
    expect(problems({ code: 'בוקר' })).toEqual({ code: 'אותיות באנגלית ומספרים' })
    const day = [ok, { ...ok, time: '15:00-23:00' }]
    expect(templateShiftProblems(day[1], day)).toEqual({ code: 'הקוד כבר ביום הזה' })
  })

  it('the hours (the same start and end is a whole day), and wanted below min', () => {
    expect(problems({ time: '07:00-' })).toEqual({ time: 'שעות לא תקינות' })
    expect(problems({ time: '24:00-08:00' })).toEqual({ time: 'שעות לא תקינות' })
    expect(problems({ time: '13:00-13:00' })).toEqual({}) // 24 hours, as the medics' shifts
    expect(problems({ min: 3, wanted: 2 })).toEqual({ wanted: 'הרצוי קטן מהמינימום' })
  })

  it('the whole template is good only when every day is', () => {
    const template: WeekTemplate = threeShiftsTemplate()
    expect(templateIsValid(template)).toBe(true)
    template.days[4][1] = { ...template.days[4][1], code: 'M' }
    expect(templateIsValid(template)).toBe(false)
  })

  it('a saved template is trusted only in its shape', () => {
    expect(isTemplateShaped(threeShiftsTemplate())).toBe(true)
    expect(isTemplateShaped({ days: [[], []] })).toBe(false)
    expect(isTemplateShaped({ days: [[{ code: 'M' }], [], [], [], [], [], []] })).toBe(false)
    const named = { code: 'M', time: '07:00-15:00', min: 1, wanted: 1, name: 'פתיחה' }
    expect(isTemplateShaped({ days: [[named], [], [], [], [], [], []] })).toBe(true)
    expect(isTemplateShaped({ days: [[{ ...named, name: 7 }], [], [], [], [], [], []] })).toBe(false)
  })
})
