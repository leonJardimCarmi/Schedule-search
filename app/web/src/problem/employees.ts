// Changes to the employees of the problem being built (4.2, A18). Pure
// functions: each gets the problem and returns a new one, so React sees the
// change and the tests need no page.
import type { input } from '@schedule-search/shared'
import type { Draft } from './draft.ts'

export type Employee = input.Employee

/** What the tab can change. Availability has its own tab (4.4). */
export type EmployeeChanges = Partial<Pick<Employee, 'name' | 'roles' | 'minShifts' | 'maxShifts'>>

/** The next free number: one above the highest, so numbers from a file stay as they are */
export function nextEmployeeId(draft: Draft): number {
  return Math.max(100, ...draft.employees.map((e) => e.id)) + 1
}

export function addEmployee(draft: Draft): Draft {
  return { ...draft, employees: [...draft.employees, { id: nextEmployeeId(draft), name: '' }] }
}

/**
 * A change to one employee. An optional field that becomes empty (no
 * roles, no minimum) is left out of the file, as one written by hand would be.
 */
export function updateEmployee(draft: Draft, id: number, changes: EmployeeChanges): Draft {
  return {
    ...draft,
    employees: draft.employees.map((employee) => {
      if (employee.id !== id) return employee
      const updated: Employee = { ...employee, ...changes }
      if (updated.roles?.length === 0) delete updated.roles
      if (updated.minShifts === undefined) delete updated.minShifts
      if (updated.maxShifts === undefined) delete updated.maxShifts
      return updated
    }),
  }
}

/** Removes an employee, and with it their availability */
export function removeEmployee(draft: Draft, id: number): Draft {
  return { ...draft, employees: draft.employees.filter((e) => e.id !== id) }
}

/** Every role in the problem, of employees and of shifts, for suggestions: in Hebrew order */
export function allRoles(draft: Draft): string[] {
  const roles = new Set<string>()
  for (const e of draft.employees) for (const role of e.roles ?? []) roles.add(role)
  for (const s of draft.shifts) if (s.role) roles.add(s.role)
  return [...roles].sort((a, b) => a.localeCompare(b, 'he'))
}

/** What is wrong with an employee, by field, in the words of the tab (A4) */
export interface EmployeeProblems {
  name?: string
  minShifts?: string
}

export function employeeProblems(employee: Employee, all: Employee[]): EmployeeProblems {
  const problems: EmployeeProblems = {}
  const name = employee.name.trim()
  if (name === '') problems.name = 'חסר שם'
  else if (all.some((other) => other.id !== employee.id && other.name.trim() === name)) problems.name = 'יש עוד עובד בשם הזה'
  const { minShifts, maxShifts } = employee
  if (minShifts !== undefined && maxShifts !== undefined && minShifts > maxShifts) {
    problems.minShifts = 'המינימום גדול מהמקסימום'
  }
  return problems
}
