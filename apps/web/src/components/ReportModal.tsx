'use client';

import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';

export function ReportModal({
  targetType,
  targetId,
  targetLabel,
  onClose,
}: {
  targetType: 'listing' | 'rfq' | 'message' | 'user' | 'organization';
  targetId: string;
  targetLabel: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('misleading_claim');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('/api/v1/reports', {
        method: 'POST',
        body: {
          target_type: targetType,
          target_id: targetId,
          reason,
          details: details.trim() || undefined,
        },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not submit report. Please sign in and retry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="report-modal-title">
      <div className="modal-panel stack-md">
        <div className="row-between">
          <h2 id="report-modal-title" style={{ margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flag size={18} aria-hidden="true" />
            Report Content
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close report dialog">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p className="subtle" style={{ margin: 0 }}>
          Reporting <strong>{targetLabel}</strong> ({targetType}). Reports enter the moderator review queue.
        </p>

        {done ? (
          <div className="callout callout-ok" role="status">
            <div>
              <p className="callout-title">Report submitted</p>
              <p style={{ margin: 0 }}>Thank you. A moderator will review this report shortly.</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form-stack">
            <div className="field">
              <label htmlFor="report-reason">Reason</label>
              <select
                id="report-reason"
                className="select"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                <option value="misleading_claim">Misleading claim or fake certificate</option>
                <option value="fraud">Suspected fraud</option>
                <option value="spam">Spam or duplicate</option>
                <option value="inappropriate">Inappropriate or non-agricultural item</option>
                <option value="harassment">Harassment or abusive conduct</option>
                <option value="other">Other safety concern</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="report-details">Factual details (optional)</label>
              <textarea
                id="report-details"
                className="textarea"
                maxLength={2000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe what seems inaccurate or unsafe (no passwords or payment numbers)."
              />
            </div>
            {error ? <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-danger" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}

        {done ? (
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={onClose}>Close</button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
