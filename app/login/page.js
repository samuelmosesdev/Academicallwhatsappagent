'use client';
import { useState } from 'react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { window.location.href = '/dashboard'; return; }
    setError(d.error || 'Could not sign in.');
    setBusy(false);
  }

  return (
    <main className="login">
      <section className="login-art" aria-hidden="true">
        <div />
        <div>
          <h1>Every student question, answered.</h1>
          <p>Your WhatsApp line replies in seconds, hands buyers to you, and keeps the whole conversation in one place.</p>
        </div>
        <small>Academical WhatsApp Agent</small>
      </section>
      <section className="login-form">
        <form onSubmit={submit}>
          <h2>Sign in</h2>
          {error && <div className="err-box" role="alert">{error}</div>}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pw">Password</label>
            <input id="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button className="btn primary" style={{ width: '100%', padding: 12 }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </section>
    </main>
  );
}
