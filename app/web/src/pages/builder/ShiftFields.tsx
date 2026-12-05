import { Autocomplete, Group, NumberInput, TextInput, type NumberInputProps } from '@mantine/core'
import { useState } from 'react'
import type { TemplateShiftProblems } from '../../problem/template.ts'

export interface ShiftValues {
  time: string
  min: number
  wanted: number
  role?: string
}

interface Props {
  /** Names the fields for a screen reader and the tests: "יום ראשון, M" */
  who: string
  value: ShiftValues
  onChange: (changes: Partial<ShiftValues>) => void
  problems: Omit<TemplateShiftProblems, 'code'>
  roles: string[]
}

/** The fields of one shift: its hours, how many people, and its role. The
 *  same for a shift of the template and for a shift of the period. */
export function ShiftFields({ who, value, onChange, problems, roles }: Props) {
  const [start = '', end = ''] = value.time.split('-')
  return (
    <Group gap="xs" align="flex-start" wrap="nowrap">
      <TextInput
        type="time"
        aria-label={`התחלה, ${who}`}
        value={start}
        onChange={(e) => onChange({ time: `${e.currentTarget.value}-${end}` })}
        error={problems.time}
        w={120}
      />
      <TextInput
        type="time"
        aria-label={`סוף, ${who}`}
        value={end}
        onChange={(e) => onChange({ time: `${start}-${e.currentTarget.value}` })}
        w={120}
      />
      <CountInput aria-label={`מינימום, ${who}`} value={value.min} onChange={(min) => onChange({ min })} />
      <CountInput
        aria-label={`רצוי, ${who}`}
        value={value.wanted}
        onChange={(wanted) => onChange({ wanted })}
        error={problems.wanted}
      />
      <Autocomplete
        aria-label={`תפקיד, ${who}`}
        value={value.role ?? ''}
        onChange={(role) => onChange({ role: role.trim() === '' ? undefined : role })}
        data={roles}
        placeholder="כולם"
        w={140}
      />
    </Group>
  )
}

type CountInputProps = Omit<NumberInputProps, 'value' | 'onChange'> & {
  value: number
  onChange: (value: number) => void
}

/**
 * A count that is always a number in the problem, but may be empty while it
 * is typed: the field keeps its own text, and the problem gets each number.
 * An empty field goes back to the last number when it is left.
 */
function CountInput({ value, onChange, ...props }: CountInputProps) {
  const [text, setText] = useState<string | number>(value)
  // The problem changed from elsewhere (another shift, a new template): show it
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    setText(value)
  }
  return (
    <NumberInput
      {...props}
      value={text}
      onChange={(v) => {
        setText(v)
        if (typeof v === 'number') onChange(v)
      }}
      onBlur={() => text === '' && setText(value)}
      min={0}
      allowDecimal={false}
      allowNegative={false}
      w={80}
    />
  )
}
