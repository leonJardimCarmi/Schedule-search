import { Alert, Code, List, Text } from '@mantine/core'
import type { ResultProblem } from '@schedule-search/shared'
import { problemDetail, problemTitle } from './problemText.ts'

interface Props {
  fileName: string
  problem: ResultProblem
}

/** Why the file could not be opened, in words, and where for a schema error. */
export function LoadError({ fileName, problem }: Props) {
  return (
    <Alert color="red" title={problemTitle(problem)}>
      <Text size="sm">
        <bdi>{fileName}</bdi>: {problemDetail(problem)}
      </Text>
      {problem.kind === 'invalid' && (
        <List size="sm" mt="xs">
          {problem.errors.map((error, i) => (
            <List.Item key={i}>
              {/* paths and Ajv's messages are English: left to right (A4) */}
              <Code dir="ltr">{error.path}</Code> <bdi>{error.message}</bdi>
            </List.Item>
          ))}
        </List>
      )}
    </Alert>
  )
}
