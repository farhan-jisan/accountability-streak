import { useSyncExternalStore } from 'react'
import { friendlyError } from '../data/session'

let message = ''
const listeners = new Set<() => void>()

function set(next: string) {
  message = next
  listeners.forEach((listener) => listener())
}

export function showError(error: unknown) {
  console.error(error)
  set(friendlyError(error))
}
export const clearError = () => set('')

export const useErrorMessage = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => message,
  )
