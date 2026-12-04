import { AppShell, Button, FileButton, Group, Text, Title } from '@mantine/core'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useOpenedResult } from '../load/openedResult.ts'

const pages = [
  { to: '/', label: 'עמוד ראשי', end: true },
  { to: '/schedules', label: 'סידורים', end: false },
  { to: '/build', label: 'בניית סידור', end: false },
]

/** The frame of every page (A10): one header bar with the app's name, the
 *  pages, and the open file with the button to open another. */
export function AppLayout() {
  const { opened, openFile } = useOpenedResult()
  const { pathname } = useLocation()

  return (
    <AppShell header={{ height: 60 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group wrap="nowrap" gap="xl">
            <Title order={1} size="h3">
              סידור משמרות
            </Title>
            <Group component="nav" aria-label="ניווט" gap={4} wrap="nowrap">
              {pages.map((page) => {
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
                  >
                    {page.label}
                  </Button>
                )
              })}
            </Group>
          </Group>
          <Group wrap="nowrap">
            {opened && (
              <Text size="sm" c="dimmed" visibleFrom="sm">
                <bdi>{opened.fileName}</bdi>
              </Text>
            )}
            <FileButton
              onChange={(file) => file && openFile(file)}
              accept="application/json,.json"
              inputProps={{ 'aria-label': 'קובץ תוצאה' }}
            >
              {(props) => (
                <Button variant="default" {...props}>
                  פתח קובץ תוצאה
                </Button>
              )}
            </FileButton>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  )
}
