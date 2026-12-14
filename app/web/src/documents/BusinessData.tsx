import { Button, Center, Loader, Stack, Text } from '@mantine/core'
import type { DocumentKind } from '@schedule-search/shared'
import { useCallback, useContext, useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import { useMe } from '../auth/authContext.ts'
import { EmployeeApp } from '../employee/EmployeeApp.tsx'
import { asInUse, type InUse } from '../load/inUse.ts'
import { OpenedResultProvider } from '../load/OpenedResultProvider.tsx'
import type { HandMade } from '../manual/handMade.ts'
import { HandMadeProvider } from '../manual/HandMadeProvider.tsx'
import { isHandMade } from '../manual/handMadeStorage.ts'
import { DraftProvider } from '../problem/DraftProvider.tsx'
import { asStoredDraft, type StoredDraft } from '../problem/draftStorage.ts'
import { BrowserWorkImport } from './BrowserWorkImport.tsx'
import { DocumentsContext, StoreContext, type Documents } from './documentsContext.ts'
import { useSyncedDocument } from './useSyncedDocument.ts'

/**
 * The business's work (step 6.4), for every page of a signed-in user: the
 * problem being built, the hand-made schedule and the result in use, loaded
 * from the account together, and saved there on every change. A new key per
 * business, so nothing of one business stays when another signs in.
 */
export function BusinessData() {
  const me = useMe()
  // An employee has no access to the business's work (A22): their own app instead (6.6)
  if (me.role === 'employee') return <EmployeeApp />
  return <Business key={me.business.id} />
}

function Business() {
  const store = useContext(StoreContext)
  const [problems, setProblems] = useState<Documents['problems']>({})
  const report = useCallback<Documents['report']>(
    (kind: DocumentKind, problem) =>
      setProblems((current) => {
        if (problem === null && !(kind in current)) return current
        const next = { ...current }
        if (problem === null) delete next[kind]
        else next[kind] = problem
        return next
      }),
    [],
  )
  const documents = useMemo<Documents>(() => ({ store, problems, report }), [store, problems, report])
  return (
    <DocumentsContext.Provider value={documents}>
      <BusinessDocuments />
    </DocumentsContext.Provider>
  )
}

const asHandMade = (value: unknown): HandMade | null => (isHandMade(value) ? value : null)

function BusinessDocuments() {
  const [draft, saveDraft, reloadDraft] = useSyncedDocument<StoredDraft>('draft', asStoredDraft)
  const [handMade, saveHandMade, reloadHandMade] = useSyncedDocument<HandMade>('handMade', asHandMade)
  const [inUse, saveInUse, reloadInUse] = useSyncedDocument<InUse>('inUse', asInUse)
  const all = [draft, handMade, inUse]

  if (all.some((d) => d.status === 'failed')) {
    return (
      <Center h="100vh">
        <Stack align="center">
          <Text>לא הצלחנו לטעון את העבודה של העסק מהשרת.</Text>
          <Button
            onClick={() => {
              reloadDraft()
              reloadHandMade()
              reloadInUse()
            }}
          >
            נסה שוב
          </Button>
        </Stack>
      </Center>
    )
  }
  if (draft.status !== 'ready' || handMade.status !== 'ready' || inUse.status !== 'ready') {
    return (
      <Center h="100vh">
        <Loader aria-label="טוען את העבודה של העסק" />
      </Center>
    )
  }
  return (
    <OpenedResultProvider inUse={inUse.value} save={saveInUse}>
      <DraftProvider stored={draft.value} save={saveDraft}>
        <HandMadeProvider handMade={handMade.value} save={saveHandMade}>
          <BrowserWorkImport
            draft={draft.value}
            handMade={handMade.value}
            saveDraft={saveDraft}
            saveHandMade={saveHandMade}
          />
          <Outlet />
        </HandMadeProvider>
      </DraftProvider>
    </OpenedResultProvider>
  )
}
