'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Bookmark, Flag, MessageSquare, PackageCheck, ShieldAlert } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, countryLabel, formatDate, formatMoney, formatQuantity } from '@/lib/api';
import { ReportModal } from '@/components/ReportModal';
import { ErrorState, LoadingCards } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import type { Listing, VerificationRecord } from '@/lib/types';

export default function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, primaryOrgId } = useApp();
  const [listing, setListing] = useState<Listing | null>(null);
  const [verifications, setVerifications] = useState<VerificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [sampleQty, setSampleQty] = useState('10');
  const [sampleUnit, setSampleUnit] = useState('kg');

  async function loadDetail() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<Listing>(`/api/v1/listings/${encodeURIComponent(id)}`, { auth: false });
      setListing(data);
      try {
        const vList = await apiRequest<VerificationRecord[]>('/api/v1/verifications', {
          auth: false,
          query: { entity_type: 'organization', entity_id: data.seller_organization_id },
        });
        setVerifications(Array.isArray(vList) ? vList : []);
      } catch {
        setVerifications([]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Listing could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleStartConversation() {
    if (!listing || !user) return;
    setActionMsg(null);
    try {
      await apiRequest('/api/v1/conversations', {
        method: 'POST',
        body: {
          participant_org_id: listing.seller_organization_id,
          listing_id: listing.id,
          subject: `Inquiry: ${listing.title}`,
          initial_message: `Hello, we are interested in your ${listing.crop_name} listing (${listing.available_quantity} ${listing.unit}).`,
        },
      });
      setActionMsg('Conversation started! Open Trade & Orders → Inbox to reply.');
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.detail : 'Could not start conversation.');
    }
  }

  async function handleSaveSupplier() {
    if (!listing || !user) return;
    try {
      await apiRequest('/api/v1/saved-suppliers', {
        method: 'POST',
        body: { supplier_organization_id: listing.seller_organization_id, notes: `Saved from listing ${listing.title}` },
      });
      setActionMsg('Supplier saved to your Buyer workspace.');
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.detail : 'Could not save supplier.');
    }
  }

  async function handleRequestSample(e: React.FormEvent) {
    e.preventDefault();
    if (!listing || !user || !primaryOrgId) {
      setActionMsg('Sign in with a buyer organization to request a sample.');
      return;
    }
    try {
      await apiRequest('/api/v1/samples', {
        method: 'POST',
        body: {
          listing_id: listing.id,
          buyer_organization_id: primaryOrgId,
          seller_organization_id: listing.seller_organization_id,
          quantity: Number(sampleQty),
          unit: sampleUnit,
          notes: `Sample inquiry for ${listing.title}`,
        },
      });
      setActionMsg('Sample request recorded. Track it in Buyer → Samples.');
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.detail : 'Sample request could not be created.');
    }
  }

  if (loading) {
    return (
      <div className="container page-shell">
        <LoadingCards count={2} />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="container page-shell stack-md">
        <Link href="/catalog" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}>
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Catalog
        </Link>
        <ErrorState message={error ?? 'Listing not found.'} onRetry={() => void loadDetail()} />
      </div>
    );
  }

  return (
    <div className="container page-shell stack-lg">
      <div className="row-between">
        <Link href="/catalog" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Catalog
        </Link>
        <div className="row-wrap">
          {user ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleSaveSupplier()}>
              <Bookmark size={14} aria-hidden="true" />
              Save Supplier
            </button>
          ) : null}
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setReportOpen(true)}>
            <Flag size={14} aria-hidden="true" />
            Report Listing
          </button>
        </div>
      </div>

      {actionMsg ? (
        <div className="callout callout-info" role="status">
          <div>{actionMsg}</div>
        </div>
      ) : null}

      <div className="split-editorial" style={{ alignItems: 'start' }}>
        <div className="card stack-md">
          <div className="row-wrap">
            <span className="badge badge-info">{listing.category_slug}</span>
            <StatusBadge status={listing.moderation_status} />
            <StatusBadge status={listing.status} />
            {listing.is_synthetic ? <span className="badge badge-warn">Synthetic Fixture Data</span> : null}
          </div>

          <h1 className="page-title" style={{ margin: 0 }}>{listing.title}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {listing.crop_name}{listing.variety ? ` · ${listing.variety}` : ''} · Grade {listing.grade}
          </p>

          <div className="kv-grid">
            <div className="kv-item">
              <div className="kv-label">Available Quantity</div>
              <div className="kv-value">{formatQuantity(listing.available_quantity, listing.unit)}</div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Indicative Price</div>
              <div className="kv-value">
                {formatMoney(listing.price_per_unit, listing.currency_code)} / {listing.unit.toUpperCase()}
              </div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Minimum Order</div>
              <div className="kv-value">{listing.min_order_quantity ? formatQuantity(listing.min_order_quantity, listing.unit) : 'Flexible'}</div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Origin</div>
              <div className="kv-value">{listing.origin_region ? `${listing.origin_region}, ` : ''}{countryLabel(listing.origin_country)}</div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Packaging</div>
              <div className="kv-value">{listing.packaging ?? 'Discuss with supplier'}</div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Updated</div>
              <div className="kv-value">{formatDate(listing.updated_at)}</div>
            </div>
          </div>

          <hr className="divider" />
          <div>
            <h2 style={{ fontSize: '1.15rem', marginBottom: 6 }}>Specification &amp; Notes</h2>
            <p className="muted" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
              {listing.description ?? 'No additional notes provided by the supplier.'}
            </p>
          </div>
        </div>

        <div className="stack-md">
          <div className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Supplier &amp; Direct Inquiry</h2>
            <p className="muted" style={{ margin: 0 }}>
              <strong>{listing.seller_name ?? 'Marketplace Organization'}</strong>
            </p>
            <div className="callout callout-warn" style={{ fontSize: '0.84rem' }}>
              <ShieldAlert size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>Always verify export licenses, phytosanitary certificates, and payment terms independently. Zero platform escrow.</span>
            </div>

            {user ? (
              <button type="button" className="btn btn-primary" onClick={() => void handleStartConversation()}>
                <MessageSquare size={16} aria-hidden="true" />
                Start Conversation
              </button>
            ) : (
              <Link href="/auth/login" className="btn btn-primary">Sign in to message supplier</Link>
            )}

            <hr className="divider" />
            <h3 style={{ fontSize: '1.05rem', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <PackageCheck size={17} aria-hidden="true" />
              Request Pre-Shipment Sample
            </h3>
            <form onSubmit={handleRequestSample} className="form-stack">
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="sample-qty">Quantity</label>
                  <input id="sample-qty" className="input" type="number" min="0.1" step="any" value={sampleQty} onChange={(e) => setSampleQty(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="sample-unit">Unit</label>
                  <select id="sample-unit" className="select" value={sampleUnit} onChange={(e) => setSampleUnit(e.target.value)}>
                    <option value="kg">kg</option>
                    <option value="crate">crate</option>
                    <option value="box">box</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="btn btn-secondary" disabled={!user}>
                {user ? 'Send Sample Request' : 'Sign in to request sample'}
              </button>
            </form>
          </div>

          <div className="card stack-sm">
            <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Independent Verification Records</h2>
            {verifications.length === 0 ? (
              <p className="subtle" style={{ margin: 0 }}>
                No independent verification records attached yet. Treat supplier claims as self-declared until checked.
              </p>
            ) : (
              verifications.map((v) => (
                <div key={v.id} className="kv-item stack-sm" style={{ gap: 4 }}>
                  <div className="row-between">
                    <strong>{v.check_type}</strong>
                    <StatusBadge status={v.outcome} />
                  </div>
                  <div className="subtle">Source: {v.source_name} · Scope: {v.scope}</div>
                  <div className="subtle">Checked: {formatDate(v.checked_at)} · Expires: {formatDate(v.expires_at)}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {reportOpen ? (
        <ReportModal
          targetType="listing"
          targetId={listing.id}
          targetLabel={listing.title}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </div>
  );
}
