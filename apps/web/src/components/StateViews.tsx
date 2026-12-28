'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, Inbox, Lock, RefreshCw } from 'lucide-react';

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div className="grid-3" role="status" aria-live="polite" aria-label="Loading content">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card stack-sm">
          <div className="skeleton" style={{ width: '40%', height: 14 }} />
          <div className="skeleton" style={{ width: '80%', height: 22 }} />
          <div className="skeleton" style={{ width: '65%', height: 14 }} />
          <div className="skeleton" style={{ width: '100%', height: 34, marginTop: 8 }} />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}) {
  return (
    <div className="state-box stack-sm" style={{ alignItems: 'center' }}>
      <Inbox size={28} aria-hidden="true" style={{ color: 'var(--ink-subtle)' }} />
      <h3 style={{ margin: 0, fontSize: '1.15rem' }}>{title}</h3>
      <p className="muted" style={{ margin: 0, maxWidth: '48ch' }}>{description}</p>
      {actionLabel && actionHref ? (
        <Link href={actionHref} className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
          {actionLabel}
        </Link>
      ) : null}
      {actionLabel && onAction ? (
        <button type="button" className="btn btn-primary btn-sm" onClick={onAction} style={{ marginTop: 8 }}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="callout callout-danger" role="alert" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <div className="row-wrap" style={{ alignItems: 'flex-start' }}>
        <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <p className="callout-title">Unable to load data</p>
          <p style={{ margin: 0 }}>{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function AuthGate({ roleLabel }: { roleLabel: string }) {
  return (
    <div className="container page-shell">
      <div className="state-box stack-md" style={{ maxWidth: 540, marginInline: 'auto', alignItems: 'center' }}>
        <Lock size={30} aria-hidden="true" style={{ color: 'var(--forest)' }} />
        <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Sign in to open {roleLabel}</h1>
        <p className="muted" style={{ margin: 0 }}>
          Workspace routes enforce role and organization isolation against the live API. Sign in or create a free account to continue.
        </p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <Link href="/auth/login" className="btn btn-primary">Sign in</Link>
          <Link href="/auth/register" className="btn btn-secondary">Create account</Link>
        </div>
      </div>
    </div>
  );
}
