'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';

function ResetForm() {
  const params = useSearchParams();
  const [token, setToken] = useState(params.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiRequest('/api/v1/auth/reset', {
        method: 'POST',
        auth: false,
        body: { token: token.trim(), new_password: newPassword },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Reset failed. Verify the token and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container page-shell">
      <div className="card stack-md" style={{ maxWidth: 480, marginInline: 'auto' }}>
        <header>
          <p className="eyebrow">Account Recovery</p>
          <h1 className="page-title" style={{ fontSize: '1.8rem' }}>Reset password</h1>
          <p className="muted" style={{ margin: 0 }}>
            Resetting your password revokes all active refresh tokens immediately.
          </p>
        </header>

        {done ? (
          <div className="callout callout-ok" role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <div>
              <p className="callout-title">Password updated</p>
              <p style={{ margin: 0 }}>You can now sign in with your new password.</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form-stack">
            <div className="field">
              <label htmlFor="rst-token">Reset token</label>
              <input id="rst-token" className="input" value={token} onChange={(e) => setToken(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="rst-pass">New password (min 8 characters)</label>
              <input id="rst-pass" className="input" type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>
            {error ? <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <ShieldCheck size={16} aria-hidden="true" />
              {loading ? 'Updating…' : 'Set New Password'}
            </button>
          </form>
        )}

        <Link href="/auth/login" className="subtle">← Back to Sign in</Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="container page-shell"><div className="skeleton" style={{ height: 260 }} /></div>}>
      <ResetForm />
    </Suspense>
  );
}
