// The pages and moving between them (A10, step 2.1).
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from './test/render.tsx'

describe('pages', () => {
  it('the main page shows the chosen schedule, the best one for now', async () => {
    renderApp('/')
    expect(await screen.findByText('cafe_december.result.json')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'כל התקופה, לכל עובד' })).toBeInTheDocument()
  })

  it('the menu in the header goes to the schedules and back', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/')
    const menu = await screen.findByRole('navigation', { name: 'ניווט' })

    await user.click(within(menu).getByRole('link', { name: 'סידורים' }))
    expect(router.state.location.pathname).toBe('/schedules')
    expect(await screen.findByRole('heading', { name: 'סידורים' })).toBeInTheDocument()

    await user.click(within(menu).getByRole('link', { name: 'עמוד ראשי' }))
    expect(router.state.location.pathname).toBe('/')
  })

  it('the menu marks the page that is open, also under it', async () => {
    renderApp('/schedules/2')
    const menu = await screen.findByRole('navigation', { name: 'ניווט' })
    // aria-current="page": how a screen reader knows which page is open
    expect(within(menu).getByRole('link', { name: 'סידורים' })).toHaveAttribute('aria-current', 'page')
    expect(within(menu).getByRole('link', { name: 'עמוד ראשי' })).not.toHaveAttribute('aria-current')
  })

  it('on a narrow screen, ☰ opens a menu with the pages, the file and signing out; a page closes it (7.6)', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/')
    await screen.findByRole('navigation', { name: 'ניווט' })
    // jsdom is 1024 wide, so the media rule hides ☰ as on a wide screen, and a hidden element has no
    // accessible name there: it is found by its label
    const burger = screen.getByLabelText('תפריט', { selector: 'button' })
    // Closed, nothing of it is drawn: the header has it all on a wide screen
    expect(screen.queryByRole('navigation', { name: 'ניווט בתפריט' })).not.toBeInTheDocument()
    expect(burger).toHaveAttribute('aria-expanded', 'false')

    await user.click(burger)
    expect(burger).toHaveAttribute('aria-expanded', 'true')
    const menu = screen.getByRole('navigation', { name: 'ניווט בתפריט' })
    expect(
      within(menu)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['עמוד ראשי', 'סידורים', 'בניית סידור', 'צוות'])
    expect(within(menu).getByRole('link', { name: 'עמוד ראשי' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getAllByRole('button', { name: 'יציאה' })).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: 'פתח קובץ תוצאה' })).toHaveLength(2)

    // ☰ again closes it, and opens it again
    await user.click(burger)
    expect(screen.queryByRole('navigation', { name: 'ניווט בתפריט' })).not.toBeInTheDocument()
    await user.click(burger)
    await user.click(
      within(screen.getByRole('navigation', { name: 'ניווט בתפריט' })).getByRole('link', { name: 'צוות' }),
    )
    expect(router.state.location.pathname).toBe('/team')
    expect(screen.queryByRole('navigation', { name: 'ניווט בתפריט' })).not.toBeInTheDocument()
    expect(burger).toHaveAttribute('aria-expanded', 'false')
  })

  it('the schedules page links to each schedule', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/schedules')
    const links = await screen.findAllByRole('link', { name: /^סידור \d$/ })
    expect(links).toHaveLength(5)
    await user.click(links[2])
    expect(router.state.location.pathname).toBe('/schedules/3')
    expect(await screen.findByRole('heading', { name: 'סידור 3' })).toBeInTheDocument()
  })

  it('an address opens a schedule directly', async () => {
    renderApp('/schedules/4')
    expect(await screen.findByRole('heading', { name: 'סידור 4' })).toBeInTheDocument()
    expect(screen.getAllByRole('tab')).toHaveLength(4)
  })

  it('a schedule that is not in the file', async () => {
    renderApp('/schedules/9')
    expect(await screen.findByText('אין סידור כזה')).toBeInTheDocument()
    expect(screen.getByText(/בקובץ הזה יש 5 סידורים/)).toBeInTheDocument()
  })

  it('an address that is not a page', async () => {
    renderApp('/no-such-page')
    expect(await screen.findByRole('heading', { name: 'העמוד לא נמצא' })).toBeInTheDocument()
  })
})

describe('the header', () => {
  it('is a banner with the name of the app and the menu inside it', async () => {
    renderApp('/')
    const header = await screen.findByRole('banner')
    expect(within(header).getByRole('heading', { name: 'סידור משמרות' })).toBeInTheDocument()
    expect(within(header).getByRole('navigation', { name: 'ניווט' })).toBeInTheDocument()
  })
})
