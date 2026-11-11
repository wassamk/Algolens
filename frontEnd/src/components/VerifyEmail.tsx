import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, ApiError } from '../lib/api'

type Status = 'verifying' | 'success' | 'error'

// Opened from the link in the verification e-mail: /verify-email?token=... (UAM-4)
function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''

  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'error')
  const [message, setMessage] = useState(token ? '' : 'This verification link is missing its token.')

  // The token is single use, so make sure it is only sent once
  // (React StrictMode runs effects twice in development).
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true

    api<{ message: string }>('/auth/verify-email', { method: 'POST', body: { token } })
      .then((res) => {
        setStatus('success')
        setMessage(res.message)
      })
      .catch((err) => {
        setStatus('error')
        setMessage(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
      })
  }, [token])

  if (status === 'verifying') {
    return <p role="status">Verifying your e-mail address…</p>
  }

  if (status === 'success') {
    return (
      <div>
        <h2>E-mail verified</h2>
        <p role="status">{message}</p>
        <Link to="/">Go to log in</Link>
      </div>
    )
  }

  return (
    <div>
      <h2>Verification failed</h2>
      <p role="alert">{message}</p>
      <ResendForm />
      <Link to="/">Back to log in</Link>
    </div>
  )
}

// Lets the user request a fresh link when theirs has expired or was already used.
function ResendForm() {
  const [email, setEmail] = useState('')
  const [result, setResult] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!email.trim()) {
      setResult('Enter your e-mail address')
      return
    }
    setSubmitting(true)
    setResult('')
    try {
      const res = await api<{ message: string }>('/auth/resend-verification', {
        method: 'POST',
        body: { email: email.trim() },
      })
      setResult(res.message)
    } catch (err) {
      setResult(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <p>Need a new link?</p>
      <label htmlFor="resend-email">E-mail</label>
      <input
        id="resend-email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <button type="submit" disabled={submitting}>
        {submitting ? 'Sending…' : 'Send a new link'}
      </button>
      {result && <p role="status">{result}</p>}
    </form>
  )
}

export default VerifyEmail
