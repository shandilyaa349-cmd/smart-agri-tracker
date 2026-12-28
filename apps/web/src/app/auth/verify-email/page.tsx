'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MailCheck } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError } from '@/lib/api';

function VerifyForm() {
  const params = useSearchParams();
  const { user, refreshUser } = useApp();
  const [token, setToken] = useState(params.get('token') ?? '');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function requestVerificationToken() {
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{ message?: string; status?: string; dev_token?: string; adapter?: string }>(
        '/api/v1/auth/verify-email',
        { method: 'POST', body: {} }
      );
      setStatusMsg(res.message ?? `Verification requested (${res.adapter ?? res.status ?? 'ok'}).`);
      if (res.dev_token) setDevToken(res.dev_token);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not request verification token.');
    } finally {
      setLoading(false);
    }
  }

  async function confirmToken(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest('/api/v1/auth/verify-email', {
        method: 'POST',
        auth: !!user,
        body: { token: token.trim() },
      });
      setStatusMsg('Email verified successfully.');
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Verification token was rejected.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container page-shell">
      <div className="card stack-md" style={{ maxWidth: 500, marginInline: 'auto' }}>
        <header>
          <p className="eyebrow">Account Security</p>
          <h1 className="page-title" style={{ fontSize: '1.8rem' }}>Verify email</h1>
          <p className="muted" style={{ margin: 0 }}>
            Request a verification token while signed in, or paste a token to confirm email ownership.
          </p>
        </header>

        {user ? (
          <div className="kv-item row-between">
            <div>
              <strong>{user.email}</strong>
              <div className="subtle">Status: {user.email_verified ? 'Verified' : 'Not yet verified'}</div>
            </div>
            {!user.email_verified ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void requestVerificationToken()} disabled={loading}>
                Request Token
              </button>
            ) : null}
          </div>
        ) : null}

        {devToken ? (
          <div className="callout callout-info stack-sm">
            <span className="subtle">Local dev token (local_dev_no_smtp):</span>
            <code style={{ wordBreak: 'break-all' }}>{devToken}</code>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setToken(devToken)}>
              Fill Token Below
            </button>
          </div>
        ) : null}

        <form onSubmit={confirmToken} className="form-stack">
          <div className="field">
            <label htmlFor="ve-token">Verification token</label>
            <input id="ve-token" className="input" value={token} onChange={(e) => setToken(e.target.value)} required />
          </div>
          {error ? <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
          {statusMsg ? <div className="callout callout-ok" role="status">{statusMsg}</div> : null}
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <MailCheck size={16} aria-hidden="true" />
            {loading ? 'Verifying…' : 'Verify Email'}
          </button>
        </form>

        <Link href="/settings" className="subtle">← Back to Settings</Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="container page-shell"><div className="skeleton" style={{ height: 260 }} /></div>}>
      <VerifyForm />
    </Suspense>
  );
}
