'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Copy, Download, Mail, Trash2 } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError } from '@/lib/api';

const DELETE_REQUEST_ENDPOINT = (process.env.NEXT_PUBLIC_DELETE_REQUEST_ENDPOINT ?? '').trim();

export default function DeleteAccountPage() {
  const { user, logout } = useApp();

  // Authenticated direct deletion state
  const [confirmWord, setConfirmWord] = useState('');
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletedId, setDeletedId] = useState<string | null>(null);

  // Unauthenticated public web request form state
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [scope, setScope] = useState('full_account_deletion');
  const [reason, setReason] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [draftText, setDraftText] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleAuthenticatedDelete(e: React.FormEvent) {
    e.preventDefault();
    if (confirmWord !== 'DELETE') {
      setDeleteError('Type DELETE in uppercase to confirm permanent account deletion.');
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await apiRequest<{ status: string; anonymized_user_id?: string }>('/api/v1/auth/account', {
        method: 'DELETE',
        body: {
          confirm: 'DELETE',
          password: password || undefined,
        },
      });
      setDeletedId(res.anonymized_user_id ?? 'completed');
      await logout();
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.detail : 'Account deletion failed. Verify your password and try again.');
    } finally {
      setDeleting(false);
    }
  }

  function handlePreparePublicDraft(e: React.FormEvent) {
    e.preventDefault();
    setDraftError(null);
    if (!email.trim() || !email.includes('@')) {
      setDraftError('Enter a valid account email address.');
      return;
    }
    if (!role) {
      setDraftError('Select your primary account role.');
      return;
    }
    if (!acknowledged) {
      setDraftError('Confirm that you understand permanent deletion requires ownership verification.');
      return;
    }

    const record = [
      'Farmer-to-World — Account / Data Deletion Request (Draft)',
      `Generated (UTC): ${new Date().toISOString()}`,
      `Account Email: ${email.trim()}`,
      `Primary Role: ${role}`,
      `Request Scope: ${scope}`,
      `Notes: ${reason.trim() || 'None provided'}`,
      'Status: PRE-LAUNCH DRAFT (No live public deletion intake endpoint is configured yet.)',
      'Action Required: Send from the registered email address to [OWNER_SUPPORT_EMAIL] once live, or sign in above to execute DELETE /api/v1/auth/account directly.',
    ].join('\n');

    setDraftText(record);
    setCopied(false);
  }

  async function handleCopyDraft() {
    if (!draftText) return;
    try {
      await navigator.clipboard.writeText(draftText);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function handleDownloadDraft() {
    if (!draftText) return;
    const blob = new Blob([draftText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'farmer-to-world-deletion-request.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="container page-shell stack-lg">
      <header style={{ maxWidth: '72ch' }}>
        <p className="eyebrow">Google Play Account Deletion Resource</p>
        <h1 className="page-title">Delete Your Account &amp; Data</h1>
        <p className="muted" style={{ margin: 0 }}>
          If signed in, you can permanently delete and anonymize your account immediately via <code>DELETE /api/v1/auth/account</code>. Otherwise, use the public web request form below. Static HTML preserved at <a href="/policy/delete-account.html">/policy/delete-account.html</a>.
        </p>
      </header>

      {/* Section 1: Authenticated Direct Deletion */}
      <section className="card stack-md">
        <h2 style={{ fontSize: '1.3rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Trash2 size={20} aria-hidden="true" style={{ color: 'var(--danger-ink)' }} />
          1. Immediate Authenticated Deletion
        </h2>

        {deletedId ? (
          <div className="callout callout-ok" role="status">
            <CheckCircle2 size={20} aria-hidden="true" style={{ flexShrink: 0 }} />
            <div>
              <p className="callout-title">Account deleted and anonymized</p>
              <p style={{ margin: 0 }}>
                Your credentials and refresh tokens have been revoked immediately. Reference ID: <code>{deletedId}</code>.
              </p>
            </div>
          </div>
        ) : user ? (
          <form onSubmit={handleAuthenticatedDelete} className="form-stack" style={{ maxWidth: 520 }}>
            <p className="muted" style={{ margin: 0 }}>
              Signed in as <strong>{user.email}</strong>. Deleting permanently anonymizes your profile, revokes all refresh tokens, and disables login.
            </p>
            <div className="field">
              <label htmlFor="del-confirm">Type <code>DELETE</code> to confirm</label>
              <input
                id="del-confirm"
                className="input"
                value={confirmWord}
                onChange={(e) => setConfirmWord(e.target.value)}
                placeholder="DELETE"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="del-password">Current password (optional verification)</label>
              <input
                id="del-password"
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {deleteError ? <p className="field-error" role="alert" style={{ margin: 0 }}>{deleteError}</p> : null}
            <button type="submit" className="btn btn-danger" disabled={deleting}>
              {deleting ? 'Deleting account…' : 'Permanently Delete My Account'}
            </button>
          </form>
        ) : (
          <div className="callout callout-info">
            <div>
              <p className="callout-title">Not signed in</p>
              <p style={{ margin: 0 }}>
                <Link href="/auth/login">Sign in</Link> to trigger direct immediate deletion via the API, or prepare an unauthenticated deletion request draft below.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Public Web Form */}
      <section className="card stack-md">
        <h2 style={{ fontSize: '1.3rem', margin: 0 }}>2. Public Web Deletion Request Form (No App Required)</h2>

        <div className="callout callout-warn" role="status">
          <div>
            <p className="callout-title">
              {DELETE_REQUEST_ENDPOINT ? 'Live intake endpoint configured' : 'Honest pre-launch status: Draft generator only'}
            </p>
            <p style={{ margin: 0 }}>
              {DELETE_REQUEST_ENDPOINT
                ? `Configured endpoint: ${DELETE_REQUEST_ENDPOINT}`
                : 'No live public unauthenticated HTTPS deletion intake endpoint is connected yet. Submitting this form honestly generates a verifiable text/email draft — it never fakes a server submission.'}
            </p>
          </div>
        </div>

        <form onSubmit={handlePreparePublicDraft} className="form-stack" style={{ maxWidth: 620 }} noValidate>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="pub-email">Account email address</label>
              <input id="pub-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
            </div>
            <div className="field">
              <label htmlFor="pub-role">Primary account role</label>
              <select id="pub-role" className="select" value={role} onChange={(e) => setRole(e.target.value)} required>
                <option value="">Select role…</option>
                <option value="farmer">Farmer</option>
                <option value="fpo_manager">FPO Manager</option>
                <option value="buyer">Buyer</option>
                <option value="exporter">Exporter</option>
                <option value="unsure">Not sure / multiple roles</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="pub-scope">Request scope</label>
            <select id="pub-scope" className="select" value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="full_account_deletion">Full account deletion &amp; eligible PII removal</option>
              <option value="partial_data_deletion">Partial data removal (keep account active)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="pub-reason">Optional details (never include passwords or payment info)</label>
            <textarea id="pub-reason" className="textarea" maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <label className="row-wrap" style={{ alignItems: 'flex-start', cursor: 'pointer', fontSize: '0.92rem' }}>
            <input type="checkbox" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} style={{ width: 20, height: 20, marginTop: 2 }} />
            <span>I understand permanent deletion revokes access immediately, removes active listings, and requires ownership verification before processing.</span>
          </label>
          {draftError ? <p className="field-error" role="alert" style={{ margin: 0 }}>{draftError}</p> : null}
          <div className="btn-row">
            <button type="submit" className="btn btn-primary">Prepare Verifiable Request Draft</button>
          </div>
        </form>

        {draftText ? (
          <div className="stack-sm" role="region" aria-live="polite">
            <span className="badge badge-warn" style={{ alignSelf: 'flex-start' }}>Prepared Draft (Not Yet Sent)</span>
            <pre style={{ margin: 0, padding: 14, borderRadius: 10, background: 'var(--bg-subtle)', overflowX: 'auto', fontSize: '0.82rem' }}>
              {draftText}
            </pre>
            <div className="btn-row">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleCopyDraft()}>
                <Copy size={14} aria-hidden="true" />
                {copied ? 'Copied!' : 'Copy Request Text'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadDraft}>
                <Download size={14} aria-hidden="true" />
                Download (.txt)
              </button>
              <a
                className="btn btn-primary btn-sm"
                href={`mailto:?subject=${encodeURIComponent('Farmer-to-World Account Deletion Request')}&body=${encodeURIComponent(draftText)}`}
              >
                <Mail size={14} aria-hidden="true" />
                Open Email Draft
              </a>
            </div>
          </div>
        ) : null}
      </section>

      {/* Section 3: Deleted vs Retained */}
      <section className="card stack-md">
        <h2 style={{ fontSize: '1.3rem', margin: 0 }}>3. What is deleted vs retained</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Data type</th>
                <th>Action on deletion</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Credentials &amp; refresh tokens</td>
                <td><strong>Deleted / revoked immediately</strong></td>
                <td>Prevents future login or token refresh.</td>
              </tr>
              <tr>
                <td>Personal profile (name, email, phone)</td>
                <td><strong>Deleted or anonymized</strong></td>
                <td>Replaced with non-identifying tombstone placeholders.</td>
              </tr>
              <tr>
                <td>Active listings &amp; unpublished RFQs</td>
                <td><strong>De-listed / removed from search</strong></td>
                <td>No longer publicly visible.</td>
              </tr>
              <tr>
                <td>Orders, quotes &amp; audit records</td>
                <td><strong>Identity anonymized; record retained</strong></td>
                <td>Preserves counterparty accounting and audit integrity.</td>
              </tr>
              <tr>
                <td>Abuse reports &amp; block logs</td>
                <td><strong>Minimal record retained</strong></td>
                <td>Platform safety and legal compliance.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
