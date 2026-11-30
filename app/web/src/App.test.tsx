import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'
import { render } from './test/render.tsx'
// ?raw: Vite gives the file's text, as a user's file would be read
import medicsText from '../../../contract/examples/medics_december.result.json?raw'
import weekText from '../../../contract/examples/example_week.result.json?raw'

/** Opens a file with the "open file" button, as a user would. */
async function openFile(name: string, text: string) {
  const user = userEvent.setup()
  await user.upload(screen.getByLabelText('קובץ תוצאה'), new File([text], name))
}

describe('App', () => {
  it('shows the title', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'סידור משמרות' })).toBeInTheDocument()
  })

  it('opens the café example by itself (A7)', async () => {
    render(<App />)
    expect(await screen.findByText('cafe_december.result.json')).toBeInTheDocument()
    expect(screen.getByText(/12 עובדים · 88 משמרות/)).toBeInTheDocument()
    expect(screen.getByText(/5 סידורים בקובץ/)).toBeInTheDocument()
  })

  it('explains the marks of the table in a legend (1.3)', async () => {
    render(<App />)
    const legend = await screen.findByLabelText('מקרא')
    expect(legend).toHaveTextContent('ביקש את המשמרת')
    expect(legend).toHaveTextContent('מתחת למינימום')
  })

  it('opens another result file from the computer', async () => {
    render(<App />)
    await screen.findByText('cafe_december.result.json')
    await openFile('medics_december.result.json', medicsText)
    expect(await screen.findByText('medics_december.result.json')).toBeInTheDocument()
    expect(screen.queryByText('cafe_december.result.json')).not.toBeInTheDocument()
  })

  it('explains a file that is not JSON', async () => {
    render(<App />)
    await screen.findByText('cafe_december.result.json')
    await openFile('broken.json', '{ "formatVersion": 1, ')
    expect(await screen.findByText('הקובץ הוא לא JSON תקין')).toBeInTheDocument()
  })

  it('explains a file from a newer contract', async () => {
    render(<App />)
    await screen.findByText('cafe_december.result.json')
    const newer = { ...JSON.parse(weekText), formatVersion: 2 }
    await openFile('newer.json', JSON.stringify(newer))
    expect(await screen.findByText('הקובץ נוצר בגרסה חדשה יותר של החוזה')).toBeInTheDocument()
    expect(screen.getByText(/גרסת הקובץ היא 2/)).toBeInTheDocument()
  })

  it('shows where a file breaks the contract', async () => {
    render(<App />)
    await screen.findByText('cafe_december.result.json')
    const broken = JSON.parse(weekText)
    broken.schedules[0].shifts[0].status = 'half'
    await openFile('broken_status.json', JSON.stringify(broken))
    expect(await screen.findByText('הקובץ לא תואם לחוזה')).toBeInTheDocument()
    expect(screen.getByText('/schedules/0/shifts/0/status')).toBeInTheDocument()
  })
})
