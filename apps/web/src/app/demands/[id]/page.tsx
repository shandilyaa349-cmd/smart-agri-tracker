'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Flag, Scale } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, countryLabel, formatDate, formatMoney, formatQuantity } from '@/lib/api';
import { ReportModal } from '@/components/ReportModal';
import { ErrorState, LoadingCards } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import type { MatchResponse, RFQ, RfqMatchCandidate } from '@/lib/types';

export default function DemandDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, primaryOrgId } = useApp();
  const [rfq, setRfq] = useState<RFQ | null>(null);
  const [matches, setMatches] = useState<RfqMatchCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const [quotePrice, setQuotePrice] = useState('');
  const [quoteQty, setQuoteQty] = useState('');
  const [quoteCurrency, setQuoteCurrency] = useState('USD');
  const [quoteIncoterm, setQuoteIncoterm] = useState('FOB');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteMsg, setQuoteMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function loadRfq() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<RFQ>(`/api/v1/rfqs/${encodeURIComponent(id)}`, { auth: !!user });
      setRfq(data);
      setQuoteQty(String(data.quantity_required ?? ''));
      setQuoteCurrency(data.currency_code || 'USD');
      if (user) {
        try {
          const m = await apiRequest<MatchResponse<RfqMatchCandidate>>(`/api/v1/matches/for-rfq/${encodeURIComponent(id)}`);
          setMatches(m.matches ?? []);
        } catch {
          setMatches([]);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'RFQ could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRfq();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id]);

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!rfq || !primaryOrgId) {
      setQuoteMsg('Sign in with a supplier organization to submit a quote.');
      return;
    }
    setSubmitting(true);
    setQuoteMsg(null);
    try {
      await apiRequest('/api/v1/quotes', {
        method: 'POST',
        body: {
          rfq_id: rfq.id,
          seller_organization_id: primaryOrgId,
          quantity: Number(quoteQty),
          unit: rfq.unit,
          unit_price: Number(quotePrice),
          currency_code: quoteCurrency,
          incoterm: quoteIncoterm || undefined,
          notes: quoteNotes.trim() || undefined,
          submit: true,
        },
      });
      setQuoteMsg('Quote submitted! Track revisions inside Farmer / FPO → Offers & Quotes.');
    } catch (err) {
      setQuoteMsg(err instanceof ApiError ? err.detail : 'Quote submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="container page-shell"><LoadingCards count={2} /></div>;
  if (error || !rfq) {
    return (
      <div className="container page-shell stack-md">
        <Link href="/demands" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}>
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Demands
        </Link>
        <ErrorState message={error ?? 'RFQ not found.'} onRetry={() => void loadRfq()} />
      </div>
    );
  }

  return (
    <div className="container page-shell stack-lg">
      <div className="row-between">
        <Link href="/demands" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Demands
        </Link>
        <button type="button" className="btn btn-danger btn-sm" onClick={() => setReportOpen(true)}>
          <Flag size={14} aria-hidden="true" />
          Report RFQ
        </button>
      </div>

      <div className="split-editorial" style={{ alignItems: 'start' }}>
        <div className="card stack-md">
          <div className="row-wrap">
            <span className="badge badge-info">{rfq.category_slug}</span>
            <StatusBadge status={rfq.status} />
            <StatusBadge status={rfq.moderation_status} />
            {rfq.is_synthetic ? <span className="badge badge-warn">Synthetic Fixture Data</span> : null}
          </div>
          <h1 className="page-title" style={{ margin: 0 }}>{rfq.title}</h1>
          <p className="muted" style={{ margin: 0 }}>
            Buyer: <strong>{rfq.buyer_name ?? 'Organization'}</strong> · {rfq.crop_name} · Grade {rfq.grade_required}
          </p>
          <div className="kv-grid">
            <div className="kv-item">
              <div className="kv-label">Quantity Required</div>
              <div className="kv-value">{formatQuantity(rfq.quantity_required, rfq.unit)}</div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Target Price</div>
              <div className="kv-value">{formatMoney(rfq.target_price_per_unit, rfq.currency_code)}/{rfq.unit.toUpperCase()}</div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Destination</div>
              <div className="kv-value">{countryLabel(rfq.destination_country)}</div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Origin Pref</div>
              <div className="kv-value">{rfq.origin_country_preference ? countryLabel(rfq.origin_country_preference) : 'Any origin'}</div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Delivery Start</div>
              <div className="kv-value">{formatDate(rfq.delivery_window_start)}</div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Delivery End</div>
              <div className="kv-value">{formatDate(rfq.delivery_window_end)}</div>
            </div>
          </div>
          <hr className="divider" />
          <div>
            <h2 style={{ fontSize: '1.1rem', marginBottom: 6 }}>Packaging &amp; Notes</h2>
            <p className="muted" style={{ margin: 0 }}>{rfq.packaging_notes ?? 'Not specified'}</p>
            {rfq.description ? <p className="muted" style={{ marginTop: 8 }}>{rfq.description}</p> : null}
          </div>

          {matches.length > 0 ? (
            <>
              <hr className="divider" />
              <div className="stack-sm">
                <h2 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Scale size={17} aria-hidden="true" />
                  Deterministic Match Candidates (No paid AI API)
                </h2>
                {matches.map((m) => (
                  <div key={m.listing_id} className="kv-item stack-sm" style={{ gap: 4 }}>
                    <div className="row-between">
                      <strong>{m.title}</strong>
                      <span className="badge badge-ok">Score {m.score}</span>
                    </div>
                    <div className="subtle">{m.seller_name} · {formatQuantity(m.available_quantity, m.unit)} · {countryLabel(m.origin_country)}</div>
                    <div className="subtle">Reasons: {m.reasons.join('; ')}</div>
                    {m.limitations.length > 0 ? <div className="subtle">Limitations: {m.limitations.join('; ')}</div> : null}
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="card stack-md">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Submit Supplier Quote</h2>
          <p className="subtle" style={{ margin: 0 }}>
            Versioned quote workflow. Accepting a quote creates a manual order status record only — zero escrow.
          </p>
          {quoteMsg ? <div className="callout callout-info" role="status">{quoteMsg}</div> : null}
          {user ? (
            <form onSubmit={handleSubmitQuote} className="form-stack">
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="q-qty">Quantity ({rfq.unit})</label>
                  <input id="q-qty" className="input" type="number" step="any" min="0.01" value={quoteQty} onChange={(e) => setQuoteQty(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="q-price">Unit Price</label>
                  <input id="q-price" className="input" type="number" step="any" min="0" value={quotePrice} onChange={(e) => setQuotePrice(e.target.value)} required />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="q-curr">Currency</label>
                  <select id="q-curr" className="select" value={quoteCurrency} onChange={(e) => setQuoteCurrency(e.target.value)}>
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="AED">AED</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="q-inc">Incoterm</label>
                  <select id="q-inc" className="select" value={quoteIncoterm} onChange={(e) => setQuoteIncoterm(e.target.value)}>
                    <option value="FOB">FOB</option>
                    <option value="CIF">CIF</option>
                    <option value="CFR">CFR</option>
                    <option value="EXW">EXW</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="q-notes">Terms &amp; notes</label>
                <textarea id="q-notes" className="textarea" value={quoteNotes} onChange={(e) => setQuoteNotes(e.target.value)} placeholder="Lead time, packhouse specs, payment terms outside platform..." />
              </div>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit Quote'}
              </button>
            </form>
          ) : (
            <Link href="/auth/login" className="btn btn-primary">Sign in to submit a quote</Link>
          )}
        </div>
      </div>

      {reportOpen ? (
        <ReportModal targetType="rfq" targetId={rfq.id} targetLabel={rfq.title} onClose={() => setReportOpen(false)} />
      ) : null}
    </div>
  );
}
