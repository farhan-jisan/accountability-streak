import { useState, type FormEvent } from 'react'
import { logIn, resetPassword, signUp } from '../data/session'
import { Field, FormError, useSave } from './forms'

export function Login({ invited }: { invited: boolean }) {
  const [creating, setCreating] = useState(invited)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [note, setNote] = useState('')
  const { busy, error, setError, save } = useSave()

  function submit(e: FormEvent) {
    e.preventDefault()
    setNote('')
    save(() => (creating ? signUp(name, email, password, remember) : logIn(email, password, remember)))
  }

  function forgot() {
    setNote('')
    if (!email.trim()) return setError('Type your email above, then press "Forgot password?" again.')
    save(
      () => resetPassword(email),
      () => setNote('If that email has an account, a reset link is on its way.'),
    )
  }

  return (
    <main className="solo">
      <h1>{creating ? 'Create your account' : 'Log in'}</h1>
      <p>{invited ? 'You have a group invite. Sign in to join it.' : 'Study a bit every day, with friends watching.'}</p>
      <form className="stack" onSubmit={submit}>
        {creating && (
          <Field label="Your name" hint="Friends see this.">
            <input name="name" autoComplete="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
        )}
        <Field label="Email">
          <input
            type="email"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password" hint={creating ? 'At least 6 characters.' : undefined}>
          <input
            key={creating ? 'new' : 'current'}
            type="password"
            name="password"
            autoComplete={creating ? 'new-password' : 'current-password'}
            required
            minLength={creating ? 6 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>Remember me</span>
        </label>
        <FormError message={error} />
        {note && <p role="status">{note}</p>}
        <button type="submit" className="primary" disabled={busy}>
          {creating ? 'Create account' : 'Log in'}
        </button>
      </form>
      <div className="row between">
        <button
          type="button"
          className="link"
          onClick={() => {
            setCreating(!creating)
            setError('')
            setNote('')
          }}
        >
          {creating ? 'I already have an account' : 'Create an account'}
        </button>
        {!creating && (
          <button type="button" className="link" onClick={forgot}>
            Forgot password?
          </button>
        )}
      </div>
    </main>
  )
}
