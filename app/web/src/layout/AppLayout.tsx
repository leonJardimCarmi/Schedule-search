import { AppShell, Burger, Button, FileButton, Group, Stack, Text, Title } from '@mantine/core'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useAuth, useMe } from '../auth/authContext.ts'
import { SaveProblems } from '../documents/SaveProblems.tsx'
import { useOpenedResult } from '../load/openedResult.ts'

const pages = [
  { to: '/', label: 'עמוד ראשי', end: true },
  { to: '/schedules', label: 'סידורים', end: false },
  { to: '/build', label: 'בניית סידור', end: false },
  { to: '/team', label: 'צוות', end: false },
]

/** Below this width the pages, the file and signing out move into a menu (7.6) */
const WIDE = 'md'

/** The frame of every page (A10): one header bar with the app's name, the
 *  pages, and the open file with the button to open another. On a narrow
 *  screen (a phone, 7.6) a ☰ button opens them in a menu at the side. */
export function AppLayout() {
  const { opened, openFile } = useOpenedResult()
  const { pathname } = useLocation()
  const me = useMe()
  const { signOut } = useAuth()
  const [menu, setMenu] = useState(false)

  const navigation = (inMenu: boolean) =>
    pages.map((page) => {
      const active = page.end ? pathname === page.to : pathname.startsWith(page.to)
      return (
        // NavLink marks the open page with aria-current="page"
        <Button
          key={page.to}
          component={NavLink}
          to={page.to}
          end={page.end}
          variant={active ? 'light' : 'subtle'}
          color={active ? undefined : 'gray'}
          justify={inMenu ? 'flex-start' : undefined}
          onClick={() => setMenu(false)}
        >
          {page.label}
        </Button>
      )
    })
  const openButton = (
    <FileButton
      onChange={(file) => {
        setMenu(false)
        if (file) openFile(file)
      }}
      accept="application/json,.json"
      inputProps={{ 'aria-label': 'קובץ תוצאה' }}
    >
      {(props) => (
        <Button variant="default" {...props}>
          פתח קובץ תוצאה
        </Button>
      )}
    </FileButton>
  )
  // Who is signed in, to which business (A22)
  const who = (
    <Text size="sm" aria-label="מחובר">
      <bdi>{me.person.displayName}</bdi> · <bdi>{me.business.name}</bdi>
    </Text>
  )
  const out = (
    <Button variant="subtle" color="gray" onClick={() => void signOut()}>
      יציאה
    </Button>
  )

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 260, breakpoint: WIDE, collapsed: { desktop: true, mobile: !menu } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group wrap="nowrap" gap="xl">
            <Group wrap="nowrap" gap="sm">
              <Burger
                opened={menu}
                onClick={() => setMenu(!menu)}
                hiddenFrom={WIDE}
                size="sm"
                aria-label="תפריט"
                aria-expanded={menu}
              />
              <Title order={1} size="h3">
                סידור משמרות
              </Title>
            </Group>
            <Group component="nav" aria-label="ניווט" gap={4} wrap="nowrap" visibleFrom={WIDE}>
              {navigation(false)}
            </Group>
          </Group>
          <Group wrap="nowrap" visibleFrom={WIDE}>
            {opened && (
              <Text size="sm" c="dimmed" visibleFrom="lg">
                <bdi>{opened.fileName}</bdi>
              </Text>
            )}
            {openButton}
            <div style={{ whiteSpace: 'nowrap' }}>{who}</div>
            {out}
          </Group>
        </Group>
      </AppShell.Header>

      {/* Drawn only while open: on a wide screen the header has it all */}
      <AppShell.Navbar p="md" aria-label="תפריט">
        {menu && (
          <Stack justify="space-between" h="100%">
            <Stack component="nav" aria-label="ניווט בתפריט" gap={4}>
              {navigation(true)}
            </Stack>
            <Stack gap="sm">
              {opened && (
                <Text size="sm" c="dimmed">
                  <bdi>{opened.fileName}</bdi>
                </Text>
              )}
              {openButton}
              {who}
              {out}
            </Stack>
          </Stack>
        )}
      </AppShell.Navbar>

      <AppShell.Main>
        <SaveProblems />
        <Outlet />
      </AppShell.Main>
    </AppShell>
  )
}
