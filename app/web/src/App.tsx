import { Container, List, Stack, Text, Title } from '@mantine/core'
import { SUPPORTED_FORMAT_VERSION } from '@schedule-search/shared'

// A placeholder page for step 0.2: it shows that React, Mantine and the
// right-to-left layout work. The first real screen comes in stage 1.
export default function App() {
  return (
    <Container size="sm" py="xl">
      <Stack>
        <Title order={1}>סידור משמרות</Title>
        <Text>האפליקציה רצה. המסך הראשון, הטבלה השבועית, יגיע בשלב 1.</Text>
        <Text c="dimmed">גרסת החוזה שהאפליקציה מבינה: {SUPPORTED_FORMAT_VERSION}</Text>
        <Text fw={700}>בדיקת כיוון (A4): כל שם בכיוון של עצמו</Text>
        <List>
          <List.Item>
            <bdi>מיכל אברהמי</bdi>
          </List.Item>
          <List.Item>
            <bdi>Michal Avrahami</bdi>
          </List.Item>
          <List.Item>
            משמרת בוקר: <bdi>06:30-14:30</bdi>
          </List.Item>
        </List>
      </Stack>
    </Container>
  )
}
