// render() for tests: the component inside the same providers as the real
// app (right to left, our theme), so tests see what the user sees.
import { render as testingLibraryRender } from '@testing-library/react'
import type { Me } from '@schedule-search/shared'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AuthProvider } from '../auth/AuthProvider.tsx'
import type { AuthState } from '../auth/authContext.ts'
import type { DocumentKind } from '@schedule-search/shared'
import { StoreContext } from '../documents/documentsContext.ts'
import { memoryStore } from '../documents/store.ts'
import { BUILT_IN_NAME } from '../load/builtInExample.ts'
import cafe from '../../../../contract/examples/cafe_december.result.json'
import type { HandMade } from '../manual/handMade.ts'
import type { StoredDraft } from '../problem/draftStorage.ts'
import type { WeekTemplate } from '../problem/template.ts'
import { routes } from '../routes.ts'
import { Providers } from './Providers.tsx'

export function render(ui: ReactNode) {
  return testingLibraryRender(ui, { wrapper: Providers })
}

/** The owner the tests are signed in as, unless a test says otherwise */
export const TEST_ME: Me = {
  person: { id: 1, displayName: 'Dana', email: 'dana@example.com' },
  business: { id: 1, name: 'Cafe', code: 'cafe-tlv' },
  role: 'owner',
}

/** A business that uses the café's result (the example of A7), as most tests expect */
export const CAFE_IN_USE = { fileName: BUILT_IN_NAME, result: cafe, chosenRank: null }

interface AppOptions {
  /** Who is signed in; null: the app asks the server, as the real one does */
  auth?: AuthState | null
  /** What the business's account holds (step 6.4); the café in use, unless a test says otherwise */
  documents?: Partial<Record<DocumentKind, unknown>>
  /** A store of the test's own, such as one that fails */
  store?: ReturnType<typeof memoryStore>
}

/** The whole app, opened at an address, as a user who typed it: the same
 *  routes and the same providers as the real app (App.tsx). Signed in as
 *  TEST_ME, with the business's documents in a store in memory, which the
 *  test can read (store.documents) and change. */
// What the next renderApp's business holds, and the store of the last one,
// so a test can put a problem in before it opens the app, and read what the
// app saved, as it did with the browser's storage before step 6.4
let seeded: Partial<Record<DocumentKind, unknown>> = {}
let lastStore: ReturnType<typeof memoryStore> | null = null
let reopen = false

/** The next renderApp opens the same business again: the app closed and opened, as after a refresh */
export const reopenNext = () => void (reopen = true)
const savedContent = (kind: DocumentKind) => lastStore?.documents.get(kind)?.content ?? null

export const seedDraft = (stored: StoredDraft) => void (seeded.draft = stored)
export const seedHandMade = (handMade: HandMade) => void (seeded.handMade = handMade)
export const savedDraft = () => savedContent('draft') as StoredDraft | null
export const savedTemplate = () => savedContent('template') as WeekTemplate | null
export const savedHandMade = () => savedContent('handMade') as HandMade | null

export function renderApp(
  path = '/',
  { auth = { status: 'signedIn', me: TEST_ME }, documents = { inUse: CAFE_IN_USE }, store: given }: AppOptions = {},
) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const reopened = reopen && lastStore
  const store = given ?? (reopened || memoryStore({ ...documents, ...seeded }))
  if (reopened)
    for (const [kind, content] of Object.entries(seeded)) store.saveFromElsewhere(kind as DocumentKind, content)
  seeded = {}
  reopen = false
  lastStore = store
  const result = render(
    <AuthProvider initial={auth ?? undefined}>
      <StoreContext.Provider value={store}>
        <RouterProvider router={router} />
      </StoreContext.Provider>
    </AuthProvider>,
  )
  return { ...result, router, store }
}
