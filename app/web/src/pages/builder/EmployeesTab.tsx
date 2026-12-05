import { Button, Card, Group, NumberInput, Stack, Table, TagsInput, Text, TextInput } from '@mantine/core'
import { useState } from 'react'
import { useDraft } from '../../problem/draftContext.ts'
import {
  addEmployee,
  allRoles,
  employeeProblems,
  removeEmployee,
  updateEmployee,
  type EmployeeChanges,
} from '../../problem/employees.ts'

/** The employees (4.2, A18): a row each, with their roles and how many shifts they may get */
export function EmployeesTab() {
  const { draft, change } = useDraft()
  const [confirmRemove, setConfirmRemove] = useState<number | null>(null)
  const roles = allRoles(draft)
  const update = (id: number, changes: EmployeeChanges) => change((d) => updateEmployee(d, id, changes))
  // An empty number field means "no limit": the field is left out of the file
  const count = (value: string | number) => (typeof value === 'number' ? value : undefined)

  return (
    <Card withBorder>
      <Stack>
        <Text>
          {draft.employees.length === 0
            ? 'עוד אין עובדים.'
            : draft.employees.length === 1
              ? 'עובד אחד.'
              : `${draft.employees.length} עובדים.`}{' '}
          המינימום הוא משאלה (החיפוש מנסה לעמוד בו), והמקסימום הוא גבול שלא עוברים. משמרת כפולה נספרת כשתיים.
        </Text>

        {draft.employees.length > 0 && (
          <Table.ScrollContainer minWidth={760}>
            <Table verticalSpacing="xs">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={70}>מספר</Table.Th>
                  <Table.Th>שם</Table.Th>
                  <Table.Th>תפקידים</Table.Th>
                  <Table.Th w={130}>מינימום משמרות</Table.Th>
                  <Table.Th w={130}>מקסימום משמרות</Table.Th>
                  <Table.Th w={150} />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {draft.employees.map((employee) => {
                  const problems = employeeProblems(employee, draft.employees)
                  const who = employee.name.trim() || `עובד ${employee.id}`
                  return (
                    <Table.Tr key={employee.id}>
                      <Table.Td>{employee.id}</Table.Td>
                      <Table.Td>
                        <TextInput
                          aria-label={`שם, עובד ${employee.id}`}
                          value={employee.name}
                          onChange={(e) => update(employee.id, { name: e.currentTarget.value })}
                          error={problems.name}
                        />
                      </Table.Td>
                      <Table.Td>
                        <TagsInput
                          aria-label={`תפקידים, ${who}`}
                          value={employee.roles ?? []}
                          onChange={(value) => update(employee.id, { roles: value })}
                          data={roles}
                          placeholder={(employee.roles ?? []).length === 0 ? 'בלי תפקיד' : undefined}
                          clearable
                        />
                      </Table.Td>
                      <Table.Td>
                        <NumberInput
                          aria-label={`מינימום משמרות, ${who}`}
                          value={employee.minShifts ?? ''}
                          onChange={(value) => update(employee.id, { minShifts: count(value) })}
                          min={0}
                          allowDecimal={false}
                          allowNegative={false}
                          error={problems.minShifts}
                        />
                      </Table.Td>
                      <Table.Td>
                        <NumberInput
                          aria-label={`מקסימום משמרות, ${who}`}
                          value={employee.maxShifts ?? ''}
                          onChange={(value) => update(employee.id, { maxShifts: count(value) })}
                          min={0}
                          allowDecimal={false}
                          allowNegative={false}
                        />
                      </Table.Td>
                      <Table.Td>
                        {confirmRemove === employee.id ? (
                          <Group gap={4} wrap="nowrap">
                            <Button
                              size="xs"
                              color="red"
                              onClick={() => {
                                change((d) => removeEmployee(d, employee.id))
                                setConfirmRemove(null)
                              }}
                            >
                              כן, למחוק
                            </Button>
                            <Button size="xs" variant="subtle" onClick={() => setConfirmRemove(null)}>
                              ביטול
                            </Button>
                          </Group>
                        ) : (
                          <Button
                            size="xs"
                            variant="subtle"
                            color="red"
                            aria-label={`מחק את ${who}`}
                            onClick={() => setConfirmRemove(employee.id)}
                          >
                            מחק
                          </Button>
                        )}
                      </Table.Td>
                    </Table.Tr>
                  )
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}

        <Group>
          <Button variant="default" onClick={() => change(addEmployee)}>
            הוסף עובד
          </Button>
          {roles.length > 0 && (
            <Text size="sm" c="dimmed">
              התפקידים בבעיה: {roles.join(', ')}. משמרת עם תפקיד רק למי שיש לו אותו, ומשמרת בלי תפקיד פתוחה לכולם.
            </Text>
          )}
        </Group>
      </Stack>
    </Card>
  )
}
