import { Button, Group, List, Modal, Stack, Text } from '@mantine/core'
import { useEffect, useState } from 'react'
import { useMe } from '../auth/authContext.ts'
import type { HandMade } from '../manual/handMade.ts'
import type { StoredDraft } from '../problem/draftStorage.ts'
import { clearBrowserWork, hasBrowserWork, readBrowserWork, type BrowserWork } from './browserWork.ts'
import { useDocuments } from './documentsContext.ts'

interface Props {
  /** What the account holds now: the browser's work is offered only where it holds nothing */
  draft: StoredDraft | null
  handMade: HandMade | null
  saveDraft: (next: () => StoredDraft) => void
  saveHandMade: (next: () => HandMade) => void
}

/** What could move: the browser's work where the account has nothing of that kind */
type Offer = Partial<BrowserWork>

/**
 * The first sign-in on a computer that kept work in the browser (step 6.4c,
 * the user's choice): asks whether to move it to this business's account.
 * Only what the account does not have yet is offered, so nothing in the
 * account is overwritten. Whatever the answer, the browser is cleared.
 */
export function BrowserWorkImport({ draft, handMade, saveDraft, saveHandMade }: Props) {
  const me = useMe()
  const { store } = useDocuments()
  const [offer, setOffer] = useState<Offer | null>(null)

  useEffect(() => {
    // Employees keep no work in the account (A22)
    if (me.role === 'employee' || !hasBrowserWork()) return
    let current = true
    const browser = readBrowserWork()
    // The template is not loaded with the rest (its tab loads it): asked here
    store.load('template').then(
      (template) => {
        if (!current) return
        const next: Offer = {
          ...(browser.draft && !draft && { draft: browser.draft }),
          ...(browser.template && !template && { template: browser.template }),
          ...(browser.handMade && !handMade && { handMade: browser.handMade }),
        }
        if (Object.keys(next).length === 0) clearBrowserWork()
        else setOffer(next)
      },
      () => {}, // asked again at the next sign-in
    )
    return () => {
      current = false
    }
    // Once, when the business's work has loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!offer) return null

  async function move() {
    if (!offer) return
    if (offer.draft) saveDraft(() => offer.draft!)
    if (offer.handMade) saveHandMade(() => offer.handMade!)
    if (offer.template) await store.save('template', offer.template, 0).catch(() => {})
    finish()
  }

  function finish() {
    clearBrowserWork()
    setOffer(null)
  }

  return (
    <Modal opened onClose={finish} title="עבודה ששמורה בדפדפן הזה" centered>
      <Stack>
        <Text size="sm">
          בדפדפן הזה יש עבודה מלפני שהיו חשבונות. להעביר אותה לחשבון של <bdi>{me.business.name}</bdi>?
        </Text>
        <List size="sm">
          {offer.draft && (
            <List.Item>
              בעיה: {offer.draft.draft.employees.length} עובדים, {offer.draft.draft.shifts.length} משמרות
            </List.Item>
          )}
          {offer.template && <List.Item>השבוע הרגיל</List.Item>}
          {offer.handMade && <List.Item>סידור ידני</List.Item>}
        </List>
        <Text size="sm" c="dimmed">
          בכל מקרה היא תימחק מהדפדפן, כך שמי שייכנס מהמחשב הזה לעסק אחר לא יראה אותה.
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={finish}>
            לא, למחוק
          </Button>
          <Button onClick={() => void move()}>להעביר לחשבון</Button>
        </Group>
      </Stack>
    </Modal>
  )
}
