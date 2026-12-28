'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Building2, Search } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, countryLabel, humanize } from '@/lib/api';
import { EmptyState, ErrorState, LoadingCards } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import type { PaginatedResponse, SupplierDirectoryItem } from '@/lib/types';

export default function SuppliersPage() {
  const { user } = useApp();
  const [q, setQ] = useState('');
  const [orgType, setOrgType] = useState('');
  const [country, setCountry] = useState('');
  const [items, setItems] = useState<SupplierDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function fetchSuppliers() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<PaginatedResponse<SupplierDirectoryItem>>('/api/v1/suppliers', {
        auth: false,
        query: {
          q: q.trim() || undefined,
          org_type: orgType || undefined,
          country_code: country.trim().toUpperCase() || undefined,
          limit: 40,
        },
      });
      setItems(res.items ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load supplier directory.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchSuppliers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSave(org: SupplierDirectoryItem) {
    setFeedback(null);
    try {
      await apiRequest('/api/v1/saved-suppliers', {
        method: 'POST',
        body: { supplier_organization_id: org.id, notes: `Saved from directory (${org.name})` },
      });
      setFeedback(`Saved "${org.name}" to your Buyer Workspace.`);
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.detail : 'Could not save supplier.');
    }
  }

  return (
    <div className="container page-shell stack-lg">
      <header>
        <p className="eyebrow">Public Directory</p>
        <h1 className="page-title">Suppliers &amp; FPOs</h1>
        <p className="muted" style={{ margin: 0 }}>
          Farms, Farmer Producer Organizations, and exporters registered on the platform. Verification labels reflect independent recorded checks only.
        </p>
      </header>

      <form
        className="filter-bar"
        onSubmit={(e) => {
          e.preventDefault();
          void fetchSuppliers();
        }}
      >
        <div className="field" style={{ flex: '2 1 240px' }}>
          <label htmlFor="sup-q">Search organization</label>
          <input id="sup-q" className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Sahyadri, Banana FPO" />
        </div>
        <div className="field">
          <label htmlFor="sup-type">Organization type</label>
          <select id="sup-type" className="select" value={orgType} onChange={(e) => setOrgType(e.target.value)}>
            <option value="">All types</option>
            <option value="farm">Farm</option>
            <option value="fpo">FPO</option>
            <option value="exporter">Exporter</option>
          </select>
        </div>
        <div className="field" style={{ flex: '0 1 130px' }}>
          <label htmlFor="sup-country">Country (ISO)</label>
          <input id="sup-country" className="input" maxLength={2} value={country} onChange={(e) => setCountry(e.target.value.toUpperCase())} placeholder="IN" />
        </div>
        <button type="submit" className="btn btn-primary">
          <Search size={16} aria-hidden="true" />
          Search
        </button>
      </form>

      {feedback ? <div className="callout callout-info" role="status">{feedback}</div> : null}

      {loading ? (
        <LoadingCards count={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void fetchSuppliers()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No suppliers found"
          description="Try broadening your search filters or check back as organizations register."
        />
      ) : (
        <div className="grid-3">
          {items.map((org) => (
            <article key={org.id} className="card stack-sm">
              <div className="row-between">
                <span className="badge badge-info">{humanize(org.org_type)}</span>
                <div className="row-wrap" style={{ gap: 6 }}>
                  {org.is_synthetic ? <span className="badge badge-warn">Synthetic</span> : null}
                  <StatusBadge status={org.verification_status} />
                </div>
              </div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Building2 size={17} aria-hidden="true" style={{ color: 'var(--forest)' }} />
                <Link href={`/suppliers/${org.id}`} style={{ color: 'var(--ink)' }}>{org.name}</Link>
              </h2>
              <p className="subtle" style={{ margin: 0 }}>
                {org.state_region ? `${org.state_region}, ` : ''}{countryLabel(org.country_code)}
              </p>
              <div className="row-between" style={{ marginTop: 'auto', paddingTop: 8 }}>
                <span className="subtle">{org.listing_count} approved listing{org.listing_count === 1 ? '' : 's'}</span>
                <div className="row-wrap" style={{ gap: 6 }}>
                  <Link href={`/suppliers/${org.id}`} className="btn btn-ghost btn-sm">Storefront</Link>
                  {user ? (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleSave(org)}>
                      <Bookmark size={14} aria-hidden="true" />
                      Save
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
