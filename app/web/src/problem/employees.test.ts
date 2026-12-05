import { describe, expect, it } from 'vitest'
import { newDraft, type Draft } from './draft.ts'
import { addEmployee, allRoles, employeeProblems, nextEmployeeId, removeEmployee, updateEmployee } from './employees.ts'

const empty = newDraft(new Date(2026, 11, 3))
const withTwo: Draft = {
  ...empty,
  employees: [
    { id: 104, name: 'Dana', roles: ['cashier'], availability: [{ date: '2027-01-03', type: 'available' }] },
    { id: 102, name: 'Avi' },
  ],
  shifts: [{ id: '0103-M', date: '2027-01-03', time: '07:00-15:00', min: 1, wanted: 1, role: 'barista' }],
}

describe('the employees of the problem', () => {
  it('a new employee gets the next number, above those from a file', () => {
    expect(nextEmployeeId(empty)).toBe(101)
    expect(nextEmployeeId(withTwo)).toBe(105)
    expect(addEmployee(withTwo).employees.at(-1)).toEqual({ id: 105, name: '' })
  })

  it('a change to one employee leaves the others, and their availability, as they were', () => {
    const changed = updateEmployee(withTwo, 104, { name: 'Dana Levi', maxShifts: 5 })
    expect(changed.employees[0]).toEqual({ ...withTwo.employees[0], name: 'Dana Levi', maxShifts: 5 })
    expect(changed.employees[1]).toBe(withTwo.employees[1])
  })

  it('an optional field that becomes empty is left out of the file', () => {
    const changed = updateEmployee(withTwo, 104, { roles: [], maxShifts: 5 })
    // Strict: a field set to undefined would still be there, and fail the schema's check
    expect(updateEmployee(changed, 104, { maxShifts: undefined }).employees[0]).toStrictEqual({
      id: 104,
      name: 'Dana',
      availability: withTwo.employees[0].availability,
    })
  })

  it('removing an employee removes their availability with them', () => {
    expect(removeEmployee(withTwo, 104).employees).toEqual([{ id: 102, name: 'Avi' }])
  })

  it('the roles to suggest: of employees and of shifts, once each, in order', () => {
    expect(allRoles(withTwo)).toEqual(['barista', 'cashier'])
  })
})

describe('what is wrong with an employee', () => {
  const all = [...withTwo.employees, { id: 105, name: ' Avi ' }]

  it('no name, or the name of another employee', () => {
    expect(employeeProblems({ id: 1, name: '  ' }, all)).toEqual({ name: 'חסר שם' })
    expect(employeeProblems(all[2], all)).toEqual({ name: 'יש עוד עובד בשם הזה' })
    expect(employeeProblems(all[0], all)).toEqual({})
  })

  it('a minimum above the maximum', () => {
    expect(employeeProblems({ id: 1, name: 'X', minShifts: 6, maxShifts: 5 }, [])).toEqual({
      minShifts: 'המינימום גדול מהמקסימום',
    })
    expect(employeeProblems({ id: 1, name: 'X', minShifts: 5, maxShifts: 5 }, [])).toEqual({})
  })
})
