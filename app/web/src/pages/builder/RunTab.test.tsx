import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeServer, type FakeServer } from '../../test/fakeServer.ts'
import { renderApp } from '../../test/render.tsx'
import weekResult from '../../../../../contract/examples/example_week.result.json'
import weekProblemText from '../../../../../data/example_week.json?raw'

// A body for the fake server: the JSON as it is, as the server would send it
const week: unknown = weekResult
const weekProblem: unknown = JSON.parse(weekProblemText)
const noRun = { status: 404, body: { error: 'noRun', message: 'no search was started yet' } }

/** The search tab, with no search on the server yet, and the week problem opened */
async function openWithProblem(server: FakeServer, timeLimit?: string) {
  server.answer('GET /api/runs/current', noRun)
  const user = userEvent.setup()
  renderApp('/build/run')
  await user.upload(await screen.findByLabelText('קובץ בעיה'), new File([weekProblemText], 'example_week.json'))
  await screen.findByText(/4 עובדים · 8 משמרות/)
  if (timeLimit !== undefined) {
    const input = screen.getByLabelText(/מגבלת זמן/)
    await user.clear(input)
    await user.type(input, timeLimit)
  }
  return user
}

const started = { status: 201, body: { id: 'run-1' } }

describe('the search tab', () => {
  it('is in the header menu, as "בניית סידור", and a new problem cannot be searched yet', async () => {
    fakeServer().answer('GET /api/runs/current', noRun)
    const user = userEvent.setup()
    const { router } = renderApp('/')
    await user.click(await screen.findByRole('link', { name: 'בניית סידור' }))
    expect(router.state.location.pathname).toBe('/build/period')
    await user.click(screen.getByRole('tab', { name: 'חיפוש' }))
    expect(router.state.location.pathname).toBe('/build/run')
    expect(await screen.findByRole('button', { name: 'התחל חיפוש' })).toBeDisabled()
    expect(await screen.findByText('צריך לתקן 2 שגיאות לפני החיפוש')).toBeInTheDocument()
    expect(screen.getByText(/אין עובדים/)).toBeInTheDocument()
    expect(screen.getByText(/אין משמרות/)).toBeInTheDocument()
  })

  it('the address of step 3.4, /run, leads to the search tab', async () => {
    fakeServer().answer('GET /api/runs/current', noRun)
    const { router } = renderApp('/run')
    await screen.findByRole('button', { name: 'התחל חיפוש' })
    expect(router.state.location.pathname).toBe('/build/run')
  })

  it('a search from start to end: the problem goes to the server, the progress shows, the result opens', async () => {
    const server = fakeServer()
    const user = await openWithProblem(server, '5')
    server.answer('POST /api/runs', started)
    await user.click(screen.getByRole('button', { name: 'התחל חיפוש' }))

    expect(server.requests).toContainEqual({
      request: 'POST /api/runs',
      body: { problem: weekProblem, options: { timeLimit: 5 } },
    })
    await waitFor(() => expect(server.openStreams()).toBe(1))
    expect(screen.getByText('מחפש…')).toBeInTheDocument()
    expect(screen.getByText('עוד לא נמצא סידור')).toBeInTheDocument()

    server.progress({ event: 'start', mode: 'best', shifts: 8, employees: 4 })
    server.progress({ event: 'improved', nodes: 12, ms: 0.1, score: { medium: 0, soft: 40 }, place: 0 })
    server.progress({ event: 'improved', nodes: 30, ms: 0.1, score: { medium: 0, soft: 33 }, place: 0 })
    server.progress({ event: 'improved', nodes: 35, ms: 0.1, score: { medium: 0, soft: 36 }, place: 1 })
    server.progress({ event: 'tick', nodes: 1234567, ms: 1000.3, best: { medium: 0, soft: 33 } })
    expect(await screen.findByText('בינוני 0 · רך 33')).toBeInTheDocument()
    // Each number under its own label
    expect(within(screen.getByRole('group', { name: 'צמתים שנבדקו' })).getByText('1,234,567')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'שניות' })).getByText('1.0')).toBeInTheDocument()
    expect(screen.getByText('4 עובדים · 8 משמרות')).toBeInTheDocument()
    // 3 schedules entered the list; the time is a bar, out of the 5 seconds
    expect(within(screen.getByRole('group', { name: 'פעמים שנמצא סידור טוב יותר' })).getByText('3')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'הזמן: 1.0 מתוך 5 שניות' })).toBeInTheDocument()

    server.answer('GET /api/runs/current/result', { status: 200, body: week })
    server.progress({ event: 'done', status: 'found', nodes: 1300000, ms: 1100, complete: true })
    server.end({ outcome: 'result' })

    expect(await screen.findByText('התוצאה נפתחה')).toBeInTheDocument()
    expect(screen.getByText('הסתיים')).toBeInTheDocument()
    expect(screen.getByText('נבדקו כל האפשרויות: אין סידור טוב יותר')).toBeInTheDocument()
    expect(server.openStreams()).toBe(0) // closed after "end", or the browser would connect again
    // The header names the opened result after the problem
    expect(screen.getByText(/^example_week\.json · \d\d:\d\d$/)).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'לעמוד הראשי' }))
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText(/4 עובדים · 8 משמרות/)).toBeInTheDocument()
  })

  it('stop: asks the server, and says it is stopping until the end comes', async () => {
    const server = fakeServer()
    const user = await openWithProblem(server)
    server.answer('POST /api/runs', started)
    server.answer('POST /api/runs/current/stop', { status: 202, body: {} })
    await user.click(screen.getByRole('button', { name: 'התחל חיפוש' }))
    server.progress({ event: 'start', mode: 'best', shifts: 8, employees: 4 })

    await user.click(await screen.findByRole('button', { name: 'עצור' }))
    expect(server.requests.at(-1)).toEqual({ request: 'POST /api/runs/current/stop' })
    expect(screen.getByText('עוצר…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'עצור' })).toBeDisabled()

    server.answer('GET /api/runs/current/result', { status: 200, body: week })
    server.progress({ event: 'done', status: 'found', nodes: 900, ms: 800, complete: false, stopped: 'request' })
    server.end({ outcome: 'result' })
    expect(await screen.findByText('נעצר לבקשתך: ייתכן שיש סידור טוב יותר')).toBeInTheDocument()
  })

  it('a problem that does not match the schema: the places, and the form stays', async () => {
    const server = fakeServer()
    const user = await openWithProblem(server)
    server.answer('POST /api/runs', {
      status: 400,
      body: {
        error: 'invalidProblem',
        message: 'the problem does not match problem.schema.json',
        errors: [{ path: '/employees/2', message: "must have required property 'id'" }],
      },
    })
    await user.click(screen.getByRole('button', { name: 'התחל חיפוש' }))
    expect(await screen.findByText(/קובץ הבעיה לא תואם לחוזה/)).toBeInTheDocument()
    expect(screen.getByText("/employees/2: must have required property 'id'")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'התחל חיפוש' })).toBeEnabled()
  })

  it('no server: says how to start it', async () => {
    fakeServer().answer('GET /api/runs/current', 'unreachable')
    renderApp('/build/run')
    expect(await screen.findByText(/אין חיבור לשרת/)).toHaveTextContent('npm run dev:server')
  })

  it('an engine that gave no result: why, its exit code and its messages', async () => {
    const server = fakeServer()
    const user = await openWithProblem(server)
    server.answer('POST /api/runs', started)
    await user.click(screen.getByRole('button', { name: 'התחל חיפוש' }))
    await waitFor(() => expect(server.openStreams()).toBe(1))
    server.answer('GET /api/runs/current/result', {
      status: 502,
      body: {
        error: 'engineFailed',
        message: 'the engine ended without a result',
        failure: { reason: 'notJson', exitCode: 5, messages: ['fatal: something went wrong'] },
      },
    })
    server.end({ outcome: 'failed' })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('המנוע כתב משהו שהוא לא JSON.')
    expect(alert).toHaveTextContent('קוד היציאה של המנוע: 5')
    expect(alert).toHaveTextContent('fatal: something went wrong')
  })

  it('a result with input errors: the errors are shown, and the open file stays', async () => {
    const server = fakeServer()
    const user = await openWithProblem(server)
    server.answer('POST /api/runs', started)
    await user.click(screen.getByRole('button', { name: 'התחל חיפוש' }))
    await waitFor(() => expect(server.openStreams()).toBe(1))
    server.answer('GET /api/runs/current/result', {
      status: 200,
      body: {
        formatVersion: 1,
        run: { status: 'inputError', exitCode: 1 },
        schedules: [],
        diagnostics: [{ severity: 'error', where: 'problem.json: shifts[S1]', message: 'min (3) is larger than wanted (2)' }],
      },
    })
    server.end({ outcome: 'result' })
    expect(await screen.findByText('יש שגיאות בקלט')).toBeInTheDocument()
    expect(screen.getByText('error: problem.json: shifts[S1]: min (3) is larger than wanted (2)')).toBeInTheDocument()
    expect(screen.getByText('cafe_december.result.json')).toBeInTheDocument() // still the open file
  })

  it('coming back to a search that runs: follows it from its first event', async () => {
    const server = fakeServer()
    server.answer('GET /api/runs/current', {
      status: 200,
      body: { id: 'run-1', state: 'running', stopRequested: false, latest: null },
    })
    renderApp('/build/run')
    await waitFor(() => expect(server.openStreams()).toBe(1))
    server.progress({ event: 'tick', nodes: 2048, ms: 1000, best: { medium: 4, soft: 585 } })
    expect(await screen.findByText('בינוני 4 · רך 585')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'התחל חיפוש' })).not.toBeInTheDocument()
  })

  it('a search that ended before the page opened: shown, and opened only on request', async () => {
    const server = fakeServer()
    server.answer('GET /api/runs/current', {
      status: 200,
      body: { id: 'run-1', state: 'finished', stopRequested: false, latest: null, outcome: 'result' },
    })
    server.answer('GET /api/runs/current/result', { status: 200, body: week })
    const user = userEvent.setup()
    renderApp('/build/run')
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('יש תוצאה מהחיפוש האחרון')).toBeInTheDocument()
    expect(await screen.findByText('cafe_december.result.json')).toBeInTheDocument() // not opened by itself

    await user.click(screen.getByRole('button', { name: 'פתח את התוצאה' }))
    expect(await screen.findByText('התוצאה נפתחה')).toBeInTheDocument()
    expect(screen.queryByText('cafe_december.result.json')).not.toBeInTheDocument()
  })

  it('leaving the page closes its event stream', async () => {
    const server = fakeServer()
    const user = await openWithProblem(server)
    server.answer('POST /api/runs', started)
    await user.click(screen.getByRole('button', { name: 'התחל חיפוש' }))
    await waitFor(() => expect(server.openStreams()).toBe(1))
    await user.click(screen.getByRole('link', { name: 'סידורים' }))
    expect(server.openStreams()).toBe(0)
  })
})
