'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Bookmark, Building2, MessageSquare, ShieldCheck } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, countryLabel, formatDate, formatMoney, formatQuantity, humanize } from '@/lib/api';
import { EmptyState, ErrorState, LoadingCards } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import type { Listing, PaginatedResponse, SupplierDirectoryItem, VerificationRecord } from '@/lib/types';

export default function SupplierStorefrontPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useApp();
  const [supplier, setSupplier] = useState<SupplierDirectoryItem | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [verifications, setVerifications] = useState<VerificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadStorefront() {
    setLoading(true);
    setError(null);
    try {
      const [supRes, listRes, verRes] = await Promise.allSettled([
        apiRequest<PaginatedResponse<SupplierDirectoryItem>>('/api/v1/suppliers', { auth: false, query: { limit: 100 } }),
        apiRequest<PaginatedResponse<Listing>>('/api/v1/listings', { auth: false, query: { limit: 100 } }),
        apiRequest<VerificationRecord[]>('/api/v1/verifications', { auth: false, query: { entity_type: 'organization', entity_id: id } }),
      ]);
      if (supRes.status === 'fulfilled') {
        const match = (supRes.value.items ?? []).find((s) => s.id === id) ?? null;
        setSupplier(match);
      }
      if (listRes.status === 'fulfilled') {
        setListings((listRes.value.items ?? []).filter((l) => l.seller_organization_id === id));
      }
      if (verRes.status === 'fulfilled' && Array.isArray(verRes.value)) {
        setVerifications(verRes.value);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load supplier storefront.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStorefront();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleSave() {
    setNotice(null);
    try {
      await apiRequest('/api/v1/saved-suppliers', {
        method: 'POST',
        body: { supplier_organization_id: id, notes: `Saved from storefront` },
      });
      setNotice('Supplier saved to your Buyer workspace.');
    } catch (err) {
      setNotice(err instanceof ApiError ? err.detail : 'Could not save supplier.');
    }
  }

  async function handleMessage() {
    setNotice(null);
    try {
      await apiRequest('/api/v1/conversations', {
        method: 'POST',
        body: {
          participant_org_id: id,
          subject: `Storefront inquiry: ${supplier?.name ?? 'Supplier'}`,
          initial_message: 'Hello, we would like to discuss upcoming crop availability.',
        },
      });
      setNotice('Inquiry thread created! Open Trade & Orders → Inbox.');
    } catch (err) {
      setNotice(err instanceof ApiError ? err.detail : 'Could not start conversation.');
    }
  }

  if (loading) return <div className="container page-shell"><LoadingCards count={3} /></div>;
  if (error) return <div className="container page-shell"><ErrorState message={error} onRetry={() => void loadStorefront()} /></div>;

  return (
    <div className="container page-shell stack-lg">
      <Link href="/suppliers" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}>
        <ArrowLeft size={15} aria-hidden="true" />
        Back to Suppliers
      </Link>

      {notice ? <div className="callout callout-info" role="status">{notice}</div> : null}

      <section className="card stack-md">
        <div className="row-between" style={{ alignItems: 'flex-start' }}>
          <div className="stack-sm">
            <div className="row-wrap">
              <span className="badge badge-info">{humanize(supplier?.org_type ?? 'supplier')}</span>
              {supplier?.is_synthetic ? <span className="badge badge-warn">Synthetic Fixture</span> : null}
              <StatusBadge status={supplier?.verification_status ?? 'unverified'} />
            </div>
            <h1 className="page-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
              <Building2 size={28} aria-hidden="true" style={{ color: 'var(--forest)' }} />
              {supplier?.name ?? 'Supplier Storefront'}
            </h1>
            <p className="muted" style={{ margin: 0 }}>
              {supplier?.state_region ? `${supplier.state_region}, ` : ''}{countryLabel(supplier?.country_code)}
            </p>
          </div>
          <div className="row-wrap">
            {user ? (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleSave()}>
                  <Bookmark size={14} aria-hidden="true" />
                  Save Supplier
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleMessage()}>
                  <MessageSquare size={14} aria-hidden="true" />
                  Message
                </button>
              </>
            ) : (
              <Link href="/auth/login" className="btn btn-primary btn-sm">Sign in to connect</Link>
            )}
          </div>
        </div>
      </section>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <section className="stack-md">
          <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Approved Listings ({listings.length})</h2>
          {listings.length === 0 ? (
            <EmptyState title="No public listings yet" description="This organization has no approved listings currently visible in the catalog." />
          ) : (
            <div className="stack-sm">
              {listings.map((item) => (
                <article key={item.id} className="card card-interactive stack-sm">
                  <div className="row-between">
                    <strong><Link href={`/listings/${item.id}`} style={{ color: 'var(--ink)' }}>{item.title}</Link></strong>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="subtle">
                    {item.crop_name}{item.variety ? ` · ${item.variety}` : ''} · Grade {item.grade}
                  </div>
                  <div className="subtle">
                    {formatQuantity(item.available_quantity, item.unit)} · {formatMoney(item.price_per_unit, item.currency_code)}/{item.unit.toUpperCase()}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="card stack-md">
          <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} aria-hidden="true" style={{ color: 'var(--forest)' }} />
            Independent Verification Records
          </h2>
          <p className="subtle" style={{ margin: 0 }}>
            Independent checks disclose source, scope, checked date, and expiry. Zero unverified government badges.
          </p>
          {verifications.length === 0 ? (
            <p className="subtle" style={{ margin: 0 }}>No verification records attached yet. Conduct independent due diligence before contracting.</p>
          ) : (
            verifications.map((v) => (
              <div key={v.id} className="kv-item stack-sm" style={{ gap: 4 }}>
                <div className="row-between"><strong>{v.check_type}</strong><StatusBadge status={v.outcome} /></div>
                <div className="subtle">Source: {v.source_name} · Scope: {v.scope}</div>
                <div className="subtle">Checked: {formatDate(v.checked_at)} · Expires: {formatDate(v.expires_at)}</div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
