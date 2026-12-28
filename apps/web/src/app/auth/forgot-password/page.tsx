'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import type { ForgotPasswordResponse } from '@/lib/types';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ForgotPasswordResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await apiRequest<ForgotPasswordResponse>('/api/v1/auth/forgot-password', {
        method: 'POST',
        auth: false,
        body: { email: email.trim() },
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Request could not be processed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container page-shell">
      <div className="card stack-md" style={{ maxWidth: 500, marginInline: 'auto' }}>
        <header>
          <p className="eyebrow">Account Recovery</p>
          <h1 className="page-title" style={{ fontSize: '1.8rem' }}>Forgot password</h1>
          <p className="muted" style={{ margin: 0 }}>
            Enter your account email to request a password reset token. In local development without SMTP, the adapter explicitly discloses its mode.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field">
            <label htmlFor="fp-email">Email address</label>
            <input id="fp-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {error ? <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <KeyRound size={16} aria-hidden="true" />
            {loading ? 'Requesting…' : 'Request Reset Token'}
          </button>
        </form>

        {result ? (
          <div className="callout callout-info stack-sm" role="status">
            <p className="callout-title">Adapter: <code>{result.adapter}</code></p>
            <p style={{ margin: 0 }}>{result.message}</p>
            {result.dev_token ? (
              <div className="stack-sm">
                <span className="subtle">Local dev reset token (never exposed in production):</span>
                <code style={{ wordBreak: 'break-all', padding: 8, background: 'var(--bg-elevated)', borderRadius: 6 }}>
                  {result.dev_token}
                </code>
                <Link href={`/auth/reset-password?token=${encodeURIComponent(result.dev_token)}`} className="btn btn-secondary btn-sm">
                  Continue to Reset Password →
                </Link>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="row-between subtle">
          <Link href="/auth/login">← Back to Sign in</Link>
          <Link href="/auth/reset-password">Have a token?</Link>
        </div>
      </div>
    </div>
  );
}
