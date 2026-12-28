'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react';
import { humanize } from '@/lib/api';

type Tone = 'ok' | 'warn' | 'danger' | 'info' | 'neutral';

export function resolveStatusTone(status: string): Tone {
  const s = (status || '').toLowerCase();
  if (
    ['approved', 'verified', 'published', 'active', 'accepted', 'delivered', 'reconciled', 'resolved', 'passed', 'open', 'confirmed'].includes(s)
  ) {
    return 'ok';
  }
  if (['pending', 'pending_review', 'reviewing', 'under_review', 'draft', 'requested', 'documents_pending', 'submitted', 'revised', 'unverified'].includes(s)) {
    return 'warn';
  }
  if (['rejected', 'suspended', 'failed', 'expired', 'cancelled', 'dispute', 'disputed', 'flagged'].includes(s)) {
    return 'danger';
  }
  if (['dispatched', 'ready_for_shipment', 'quoted', 'quotes_received', 'pooling', 'allocated', 'reserved'].includes(s)) {
    return 'info';
  }
  return 'neutral';
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = resolveStatusTone(status);
  const Icon =
    tone === 'ok'
      ? CheckCircle2
      : tone === 'warn'
        ? Clock
        : tone === 'danger'
          ? XCircle
          : tone === 'info'
            ? Info
            : AlertTriangle;

  return (
    <span className={`badge badge-${tone}`}>
      <Icon size={13} aria-hidden="true" />
      <span>{label ?? humanize(status)}</span>
    </span>
  );
}
