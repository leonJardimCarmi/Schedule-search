import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { readDraft } from '../../problem/draftStorage.ts'
import { fakeServer } from '../../test/fakeServer.ts'
import { renderApp } from '../../test/render.tsx'
import cafeProblemText from '../../../../../data/cafe_december.json?raw'

function openEmployees() {
  fakeServer().answer('GET /api/runs/current', { status: 404, body: { error: 'noRun', message: '' } })
  const user = userEvent.setup()
  renderApp('/build/employees')
  return user
}

describe('the employees tab', () => {
  it('adds employees: a name, roles, and how many shifts', async () => {
    const user = openEmployees()
    expect(await screen.findByText(/עוד אין עובדים/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'הוסף עובד' }))
    await user.type(screen.getByLabelText('שם, עובד 101'), 'דנה לוי')
    await user.type(screen.getByRole('combobox', { name: 'תפקידים, דנה לוי' }), 'קופאית{Enter}')
    await user.type(screen.getByLabelText('מקסימום משמרות, דנה לוי'), '5')

    expect(screen.getByText(/^עובד אחד\./)).toBeInTheDocument()
    expect(readDraft()?.draft.employees).toEqual([{ id: 101, name: 'דנה לוי', roles: ['קופאית'], maxShifts: 5 }])
  })

  it('says next to a field what is wrong with it', async () => {
    const user = openEmployees()
    await user.click(await screen.findByRole('button', { name: 'הוסף עובד' }))
    expect(screen.getByText('חסר שם')).toBeInTheDocument()
    await user.type(screen.getByLabelText('שם, עובד 101'), 'Avi')
    await user.type(screen.getByLabelText('מינימום משמרות, Avi'), '6')
    await user.type(screen.getByLabelText('מקסימום משמרות, Avi'), '5')
    expect(screen.getByText('המינימום גדול מהמקסימום')).toBeInTheDocument()
  })

  it('an emptied number means no limit, and is left out of the file', async () => {
    const user = openEmployees()
    await user.click(await screen.findByRole('button', { name: 'הוסף עובד' }))
    const max = screen.getByLabelText('מקסימום משמרות, עובד 101')
    await user.type(max, '4')
    await user.clear(max)
    expect(readDraft()?.draft.employees[0]).toEqual({ id: 101, name: '' })
  })

  it('the employees of an opened file, and removing one only after saying yes', async () => {
    const user = openEmployees()
    await user.upload(await screen.findByLabelText('קובץ בעיה'), new File([cafeProblemText], 'cafe_december.json'))
    expect(await screen.findByText(/^12 עובדים\./)).toBeInTheDocument()
    const first = JSON.parse(cafeProblemText).employees[0]
    expect(screen.getByLabelText(`שם, עובד ${first.id}`)).toHaveValue(first.name)

    await user.click(screen.getByRole('button', { name: `מחק את ${first.name}` }))
    await user.click(screen.getByRole('button', { name: 'ביטול' }))
    expect(screen.getByText(/^12 עובדים\./)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: `מחק את ${first.name}` }))
    await user.click(screen.getByRole('button', { name: 'כן, למחוק' }))
    expect(screen.getByText(/^11 עובדים\./)).toBeInTheDocument()
    expect(screen.queryByLabelText(`שם, עובד ${first.id}`)).not.toBeInTheDocument()
  })

  it('suggests the roles already in the problem', async () => {
    const user = openEmployees()
    await user.upload(await screen.findByLabelText('קובץ בעיה'), new File([cafeProblemText], 'cafe_december.json'))
    expect(await screen.findByText(/התפקידים בבעיה: /)).toHaveTextContent('cashier')
    await user.click(screen.getByRole('button', { name: 'הוסף עובד' }))
    await user.type(screen.getByRole('combobox', { name: 'תפקידים, עובד 213' }), 'cas')
    await user.click(await screen.findByRole('option', { name: 'cashier' }))
    expect(readDraft()?.draft.employees.at(-1)).toEqual({ id: 213, name: '', roles: ['cashier'] })
  })
})
