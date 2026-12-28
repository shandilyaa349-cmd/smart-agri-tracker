'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { apiRequest, ApiError, countryLabel, formatMoney, formatQuantity } from '@/lib/api';
import { EmptyState, ErrorState, LoadingCards } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import type { PaginatedResponse, RFQ } from '@/lib/types';

export default function DemandsPage() {
  const [q, setQ] = useState('');
  const [destination, setDestination] = useState('');
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchRfqs(overrides?: { q?: string; destination?: string }) {
    setLoading(true);
    setError(null);
    const search = overrides?.q ?? q;
    const dest = overrides?.destination ?? destination;
    try {
      const res = await apiRequest<PaginatedResponse<RFQ>>('/api/v1/rfqs', {
        auth: false,
        query: {
          q: search.trim() || undefined,
          destination_country: dest.trim().toUpperCase() || undefined,
          limit: 40,
        },
      });
      setRfqs(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load buyer RFQs.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchRfqs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="container page-shell stack-lg">
      <div className="row-between">
        <div>
          <p className="eyebrow">Buyer Purchase Requirements</p>
          <h1 className="page-title">Open Demands (RFQs)</h1>
          <p className="muted" style={{ margin: 0 }}>
            Approved agricultural buyer requests ready for deterministic matching and versioned quotes.
          </p>
        </div>
        <Link href="/buyer" className="btn btn-primary">
          <Plus size={16} aria-hidden="true" />
          Post Buyer RFQ
        </Link>
      </div>

      <form
        className="filter-bar"
        onSubmit={(e) => {
          e.preventDefault();
          void fetchRfqs();
        }}
      >
        <div className="field" style={{ flex: '2 1 240px' }}>
          <label htmlFor="rfq-q">Search crop or specification</label>
          <input
            id="rfq-q"
            className="input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. Cavendish Banana, 20 MT"
          />
        </div>
        <div className="field" style={{ flex: '0 1 160px' }}>
          <label htmlFor="rfq-dest">Destination (ISO)</label>
          <input
            id="rfq-dest"
            className="input"
            maxLength={2}
            value={destination}
            onChange={(e) => setDestination(e.target.value.toUpperCase())}
            placeholder="AE"
          />
        </div>
        <button type="submit" className="btn btn-primary">
          <Search size={16} aria-hidden="true" />
          Filter
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setQ('');
            setDestination('');
            void fetchRfqs({ q: '', destination: '' });
          }}
        >
          Reset
        </button>
      </form>

      <p className="subtle" style={{ margin: 0 }}>
        Showing <strong>{rfqs.length}</strong> of <strong>{total}</strong> approved buyer demands
      </p>

      {loading ? (
        <LoadingCards count={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void fetchRfqs()} />
      ) : rfqs.length === 0 ? (
        <EmptyState
          title="No open buyer RFQs match your filters"
          description="Post a new RFQ from the Buyer Workspace or reset search filters."
          actionLabel="Open Buyer Workspace"
          actionHref="/buyer"
        />
      ) : (
        <div className="grid-2">
          {rfqs.map((rfq) => (
            <article key={rfq.id} className="card card-interactive stack-sm">
              <div className="row-between">
                <span className="badge badge-info">{countryLabel(rfq.destination_country)}</span>
                <div className="row-wrap" style={{ gap: 6 }}>
                  {rfq.is_synthetic ? <span className="badge badge-warn">Synthetic</span> : null}
                  <StatusBadge status={rfq.status} />
                </div>
              </div>
              <h2 className="card-title">
                <Link href={`/demands/${rfq.id}`} style={{ color: 'var(--ink)' }}>
                  {rfq.title}
                </Link>
              </h2>
              <p className="subtle" style={{ margin: 0 }}>
                {rfq.crop_name}{rfq.variety ? ` · ${rfq.variety}` : ''} · Grade {rfq.grade_required}
              </p>
              <div className="kv-grid">
                <div className="kv-item">
                  <div className="kv-label">Quantity</div>
                  <div className="kv-value">{formatQuantity(rfq.quantity_required, rfq.unit)}</div>
                </div>
                <div className="kv-item">
                  <div className="kv-label">Target Price</div>
                  <div className="kv-value">{formatMoney(rfq.target_price_per_unit, rfq.currency_code)}/{rfq.unit.toUpperCase()}</div>
                </div>
              </div>
              <div className="row-between" style={{ paddingTop: 6 }}>
                <span className="subtle">Buyer: {rfq.buyer_name ?? 'Organization'}</span>
                <Link href={`/demands/${rfq.id}`} className="btn btn-primary btn-sm">
                  View RFQ
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
