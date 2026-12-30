import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { applyImport } from '../data/actions'
import { useGroupData } from '../data/store'
import { buildPrompt, parseImport, type ImportItem } from '../logic/importer'
import { CopyButton } from './CopyButton'
import { Field, FormError, useSave } from './forms'
import { plural } from './format'
import { recheck, tooLong } from './importRules'
import { ImportRow } from './ImportRow'

export function Import() {
  const data = useGroupData()
  const { today, me } = data
  const [text, setText] = useState('')
  const [items, setItems] = useState<ImportItem[]>([])
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const [result, setResult] = useState<{ added: number; failed: string[] } | null>(null)
  // Remounts the rows for each new preview, so their fields start fresh.
  const [round, setRound] = useState(0)
  const { busy, error, setError, save } = useSave()

  function preview(e: FormEvent) {
    e.preventDefault()
    const own = <T extends { uid: string }>(rows: T[]) => rows.filter((r) => r.uid === me.uid)
    const titles = [
      ...own(data.exams).map((x) => x.subject),
      ...own(data.repeats).map((x) => x.title),
      ...own(data.goals).map((x) => x.title),
      ...data.mine.filter((t) => t.originalDue >= today).map((t) => t.title),
    ]
    const parsed = parseImport(text, today, { titles })
    setResult(null)
    if (!parsed.ok) {
      setItems([])
      return setError(parsed.error)
    }
    setError('')
    const found = parsed.items.map((item) => ({ ...item, problems: [...item.problems, ...tooLong(item)] }))
    setItems(found)
    setTicked(new Set(found.filter((i) => !i.duplicate && i.problems.length === 0).map((i) => i.key)))
    setRound(round + 1)
  }

  const edit = (key: string, changes: Partial<ImportItem>) =>
    setItems((rows) =>
      rows.map((row) => {
        if (row.key !== key) return row
        const next = { ...row, ...changes }
        return { ...next, problems: recheck(next, today) }
      }),
    )

  const tick = (key: string, on: boolean) =>
    setTicked((old) => {
      const next = new Set(old)
      if (on) next.add(key)
      else next.delete(key)
      return next
    })

  const chosen = items.filter((i) => ticked.has(i.key) && i.problems.length === 0)

  function add() {
    let failed: string[] = []
    save(
      async () => {
        failed = await applyImport(chosen)
      },
      () => {
        setResult({
          added: chosen.length - failed.length,
          failed: chosen.filter((i) => failed.includes(i.key)).map((i) => i.title),
        })
        // Failed items stay on screen to try again.
        setItems(items.filter((i) => failed.includes(i.key) || !chosen.includes(i)))
        setTicked(new Set(failed))
      },
    )
  }

  return (
    <>
      <Link to="/plan">Back to Plan</Link>
      <h1>Fill in from your AI</h1>
      <ol className="steps">
        <li>Copy the prompt.</li>
        <li>Paste it into any AI. Add your syllabus or notes, or send it alone and the AI will ask you questions.</li>
        <li>When it gives you a block of code, paste that whole reply below. Nothing is saved until you confirm.</li>
      </ol>
      <div className="row">
        <CopyButton label="Copy AI prompt" text={() => buildPrompt(today)} />
      </div>
      <form className="stack" onSubmit={preview}>
        <Field label="Your AI's reply">
          <textarea rows={7} required value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <FormError message={error} />
        <button type="submit" className="primary" disabled={busy}>
          Preview
        </button>
      </form>
      {result && (
        <div className="notice" role="status">
          <p>Added {plural(result.added, 'item')}.</p>
          {result.failed.length > 0 && (
            <>
              <p className="red">These weren't saved. Check your connection and add them again:</p>
              <ul>
                {result.failed.map((title, i) => (
                  <li key={i}>{title}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {items.length > 0 && (
        <section>
          <h2>Check before adding</h2>
          <ul className="lines sheet-paper">
            {items.map((item) => (
              <ImportRow
                key={`${round}-${item.key}`}
                item={item}
                today={today}
                ticked={ticked.has(item.key)}
                onTick={(on) => tick(item.key, on)}
                onEdit={(changes) => edit(item.key, changes)}
              />
            ))}
          </ul>
          <button type="button" className="primary" disabled={busy || chosen.length === 0} onClick={add}>
            {busy ? 'Saving…' : `Add ${plural(chosen.length, 'item')}`}
          </button>
        </section>
      )}
    </>
  )
}
