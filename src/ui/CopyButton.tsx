import { useState } from 'react'

/** Copies text, or shows it selected when the browser won't allow copying. */
export function CopyButton({ label, text, className }: { label: string; text: () => string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const [fallback, setFallback] = useState('')

  async function copy() {
    const value = text()
    try {
      await navigator.clipboard.writeText(value)
      setFallback('')
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setFallback(value)
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={copy}>
        {copied ? 'Copied' : label}
      </button>
      <span className="sr-only" role="status">
        {copied ? 'Copied to the clipboard' : ''}
      </span>
      {fallback && (
        <label className="field full">
          <span>Copying was blocked. Press and hold the text to copy it.</span>
          <textarea readOnly rows={6} value={fallback} ref={(el) => el?.select()} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  )
}
