import { useState, type ReactNode } from 'react'
import { friendlyError } from '../data/session'
import { WEEKDAYS } from './format'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function FormError({ message }: { message: string }) {
  return message ? (
    <p className="error" role="alert">
      {message}
    </p>
  ) : null
}

/** Runs a write while keeping the form open, so nothing typed is lost if it fails. */
export function useSave() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(write: () => Promise<unknown>, after?: () => void) {
    setBusy(true)
    setError('')
    const slow = setTimeout(() => setError('Still saving. Check your connection.'), 8000)
    try {
      await write()
      setError('')
      after?.()
    } catch (e) {
      console.error(e)
      setError(friendlyError(e))
    } finally {
      clearTimeout(slow)
      setBusy(false)
    }
  }

  return { busy, error, setError, save }
}

export function Submit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="primary" disabled={busy}>
      {busy ? 'Saving…' : children}
    </button>
  )
}

export function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (next: number[]) => void }) {
  return (
    <fieldset className="weekdays">
      <legend>Days</legend>
      {WEEKDAYS.map((name, day) => (
        <label key={name}>
          <input
            type="checkbox"
            checked={value.includes(day)}
            onChange={(e) => onChange(e.target.checked ? [...value, day].sort((a, b) => a - b) : value.filter((d) => d !== day))}
          />
          <span>{name}</span>
        </label>
      ))}
    </fieldset>
  )
}

/** One topic per line, without blanks or repeats. */
export const readTopics = (text: string) => [...new Set(text.split('\n').map((t) => t.trim()).filter(Boolean))]
