'use client';

import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  PackageCheck,
  Plus,
  Quote as QuoteIcon,
  Scale,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, formatDate, formatMoney, formatQuantity } from '@/lib/api';
import { AuthGate, EmptyState, ErrorState } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceShell } from '@/components/WorkspaceShell';
import type {
  MatchResponse,
  Order,
  PaginatedResponse,
  Quote,
  RFQ,
  RfqMatchCandidate,
  SampleRequest,
  SavedSearch,
  SavedSupplier,
} from '@/lib/types';

export default function BuyerWorkspacePage() {
  const { user, authLoading, primaryOrgId } = useApp();
  const [tab, setTab] = useState('dashboard');
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [saved, setSaved] = useState<SavedSupplier[]>([]);
  const [samples, setSamples] = useState<SampleRequest[]>([]);
  const [matches, setMatches] = useState<RfqMatchCandidate[]>([]);
  const [matchRfqId, setMatchRfqId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // RFQ form
  const [title, setTitle] = useState('');
  const [cropName, setCropName] = useState('');
  const [categorySlug, setCategorySlug] = useState('fresh-fruits');
  const [gradeReq, setGradeReq] = useState('A');
  const [qtyReq, setQtyReq] = useState('');
  const [unit, setUnit] = useState('mt');
  const [targetPrice, setTargetPrice] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [destCountry, setDestCountry] = useState('AE');
  const [desc, setDesc] = useState('');

  async function loadAll() {
    if (!user) return;
    setError(null);
    const [rRes, qRes, oRes, sRes, spRes] = await Promise.allSettled([
      apiRequest<PaginatedResponse<RFQ>>('/api/v1/rfqs', { query: { mine: true, limit: 50 } }),
      apiRequest<Quote[]>('/api/v1/quotes'),
      apiRequest<Order[]>('/api/v1/orders'),
      apiRequest<SavedSupplier[]>('/api/v1/saved-suppliers'),
      apiRequest<SampleRequest[]>('/api/v1/samples'),
    ]);
    if (rRes.status === 'fulfilled') setRfqs(rRes.value.items ?? []);
    if (qRes.status === 'fulfilled') setQuotes(qRes.value);
    if (oRes.status === 'fulfilled') setOrders(oRes.value);
    if (sRes.status === 'fulfilled' && Array.isArray(sRes.value)) setSaved(sRes.value);
    if (spRes.status === 'fulfilled' && Array.isArray(spRes.value)) setSamples(spRes.value);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (authLoading) return <div className="container page-shell"><div className="skeleton" style={{ height: 220 }} /></div>;
  if (!user) return <AuthGate roleLabel="Buyer Workspace" />;

  async function handleCreateRfq(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryOrgId) {
      setError('Create a buyer organization in Settings first.');
      return;
    }
    setNotice(null);
    setError(null);
    try {
      const created = await apiRequest<RFQ>('/api/v1/rfqs', {
        method: 'POST',
        body: {
          organization_id: primaryOrgId,
          title: title.trim(),
          crop_name: cropName.trim(),
          category_slug: categorySlug,
          grade_required: gradeReq.trim(),
          quantity_required: Number(qtyReq),
          unit,
          target_price_per_unit: targetPrice ? Number(targetPrice) : undefined,
          currency_code: currency,
          destination_country: destCountry.trim().toUpperCase(),
          description: desc.trim() || undefined,
        },
      });
      setTitle('');
      setCropName('');
      setQtyReq('');
      setTargetPrice('');
      setDesc('');
      setNotice(`RFQ posted (${created.title}). Status: ${created.moderation_status}.`);
      await loadAll();
      setTab('my-rfqs');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to post RFQ.');
    }
  }

  async function handleLoadMatches(rfqId: string) {
    setMatchRfqId(rfqId);
    try {
      const res = await apiRequest<MatchResponse<RfqMatchCandidate>>(`/api/v1/matches/for-rfq/${encodeURIComponent(rfqId)}`);
      setMatches(res.matches ?? []);
    } catch {
      setMatches([]);
    }
  }

  async function handleAcceptQuote(quoteId: string) {
    setNotice(null);
    setError(null);
    try {
      const res = await apiRequest<{ order: Order; already_accepted: boolean }>(`/api/v1/quotes/${encodeURIComponent(quoteId)}/accept`, {
        method: 'POST',
        body: { idempotency_key: `web-accept-${quoteId}` },
      });
      setNotice(
        res.already_accepted
          ? `Quote was already accepted — Order ${res.order.order_number} preserved.`
          : `Quote accepted! Manual order record ${res.order.order_number} created (is_escrow: false).`
      );
      await loadAll();
      setTab('history');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not accept quote.');
    }
  }

  async function handleRemoveSaved(id: string) {
    try {
      await apiRequest(`/api/v1/saved-suppliers/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setSaved((prev) => prev.filter((s) => s.id !== id));
    } catch {
      // ignore
    }
  }

  return (
    <WorkspaceShell
      roleTag="Buyer"
      title="Buyer Portal"
      subtitle="Post structured RFQs, inspect deterministic matches, compare and accept versioned quotes atomically, save suppliers, and track samples."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={16} aria-hidden="true" /> },
        { id: 'post-rfq', label: 'Post RFQ', icon: <Plus size={16} aria-hidden="true" /> },
        { id: 'my-rfqs', label: 'My RFQs', icon: <ClipboardList size={16} aria-hidden="true" /> },
        { id: 'matches', label: 'Matches', icon: <Scale size={16} aria-hidden="true" /> },
        { id: 'quotes', label: 'Quotes & Compare', icon: <QuoteIcon size={16} aria-hidden="true" /> },
        { id: 'saved', label: 'Saved Suppliers', icon: <Bookmark size={16} aria-hidden="true" /> },
        { id: 'saved-searches', label: 'Saved Searches', icon: <Search size={16} aria-hidden="true" /> },
        { id: 'samples', label: 'Samples', icon: <PackageCheck size={16} aria-hidden="true" /> },
        { id: 'history', label: 'Procurement History', icon: <ShoppingBag size={16} aria-hidden="true" /> },
      ]}
    >
      {error ? <ErrorState message={error} onRetry={() => void loadAll()} /> : null}
      {notice ? <div className="callout callout-ok" role="status">{notice}</div> : null}

      {tab === 'dashboard' ? (
        <div className="stack-lg">
          <div className="grid-4">
            <div className="card"><div className="metric-label">My RFQs</div><div className="metric-value">{rfqs.length}</div></div>
            <div className="card"><div className="metric-label">Quotes Received</div><div className="metric-value">{quotes.length}</div></div>
            <div className="card"><div className="metric-label">Manual Orders</div><div className="metric-value">{orders.length}</div></div>
            <div className="card"><div className="metric-label">Saved Suppliers</div><div className="metric-value">{saved.length}</div></div>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={() => setTab('post-rfq')}>
              <Plus size={16} aria-hidden="true" />
              Post New RFQ
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setTab('quotes')}>Compare Quotes</button>
          </div>
        </div>
      ) : null}

      {tab === 'post-rfq' ? (
        <section className="card stack-md" style={{ maxWidth: 680 }}>
          <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Post Buyer RFQ</h2>
          <form onSubmit={handleCreateRfq} className="form-stack">
            <div className="field">
              <label htmlFor="br-title">RFQ title</label>
              <input id="br-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. 20 MT G9 Cavendish Banana — Dubai Port" />
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="br-crop">Crop name</label>
                <input id="br-crop" className="input" value={cropName} onChange={(e) => setCropName(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="br-cat">Category</label>
                <select id="br-cat" className="select" value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)}>
                  <option value="fresh-fruits">Fresh Fruits</option>
                  <option value="vegetables">Vegetables</option>
                  <option value="grains-rice">Grains &amp; Rice</option>
                  <option value="spices">Spices</option>
                  <option value="pulses">Pulses</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="br-qty">Quantity required</label>
                <input id="br-qty" className="input" type="number" step="0.01" min="0.01" value={qtyReq} onChange={(e) => setQtyReq(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="br-unit">Unit</label>
                <select id="br-unit" className="select" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  <option value="mt">MT</option>
                  <option value="kg">kg</option>
                  <option value="crate">crate</option>
                  <option value="box">box</option>
                </select>
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="br-grade">Grade required</label>
                <input id="br-grade" className="input" value={gradeReq} onChange={(e) => setGradeReq(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="br-dest">Destination country (ISO)</label>
                <input id="br-dest" className="input" maxLength={2} value={destCountry} onChange={(e) => setDestCountry(e.target.value.toUpperCase())} required />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="br-price">Target price / unit</label>
                <input id="br-price" className="input" type="number" step="0.01" min="0" value={targetPrice} onChange={(e) => setTargetPrice(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="br-curr">Currency</label>
                <select id="br-curr" className="select" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="USD">USD</option>
                  <option value="AED">AED</option>
                  <option value="INR">INR</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="br-desc">Specification &amp; delivery notes</label>
              <textarea id="br-desc" className="textarea" value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary">Publish RFQ</button>
          </form>
        </section>
      ) : null}

      {tab === 'my-rfqs' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>My RFQs ({rfqs.length})</h2>
          {rfqs.length === 0 ? (
            <EmptyState title="No RFQs posted yet" description="Create your first purchase requirement to receive deterministic matches and quotes." actionLabel="Post RFQ" onAction={() => setTab('post-rfq')} />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Title</th><th>Qty</th><th>Target</th><th>Moderation</th><th>Status</th></tr></thead>
                <tbody>
                  {rfqs.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.title}</strong><div className="subtle">{r.crop_name} · Grade {r.grade_required}</div></td>
                      <td>{formatQuantity(r.quantity_required, r.unit)}</td>
                      <td>{formatMoney(r.target_price_per_unit, r.currency_code)}</td>
                      <td><StatusBadge status={r.moderation_status} /></td>
                      <td><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'matches' ? (
        <div className="stack-md">
          <div className="card stack-sm">
            <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Select RFQ for deterministic matching</h2>
            <div className="row-wrap">
              {rfqs.map((r) => (
                <button key={r.id} type="button" className={`tab-btn ${matchRfqId === r.id ? 'active' : ''}`} onClick={() => void handleLoadMatches(r.id)}>
                  {r.title}
                </button>
              ))}
            </div>
          </div>
          {matchRfqId ? (
            matches.length === 0 ? (
              <EmptyState title="No matching listings found" description="Try broadening your RFQ crop category or waiting for new moderated listings." />
            ) : (
              <div className="grid-2">
                {matches.map((m) => (
                  <div key={m.listing_id} className="card stack-sm">
                    <div className="row-between">
                      <strong>{m.title}</strong>
                      <span className="badge badge-ok">Score {m.score}</span>
                    </div>
                    <div className="subtle">{m.seller_name} · {formatQuantity(m.available_quantity, m.unit)} · {formatMoney(m.price_per_unit, m.currency_code)}</div>
                    <div className="subtle">Reasons: {m.reasons.join('; ')}</div>
                    {m.limitations.length > 0 ? <div className="subtle">Limitations: {m.limitations.join('; ')}</div> : null}
                  </div>
                ))}
              </div>
            )
          ) : null}
        </div>
      ) : null}

      {tab === 'quotes' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Quotes &amp; Comparison</h2>
          <p className="subtle" style={{ margin: 0 }}>Accepting a quote atomically creates a manual order status record (<code>is_escrow: false</code>).</p>
          {quotes.length === 0 ? (
            <EmptyState title="No quotes received yet" description="Once suppliers respond to your RFQs, compare versions and accept here." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Quote</th><th>Ver</th><th>Qty</th><th>Unit Price</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {quotes.map((q) => (
                    <tr key={q.id}>
                      <td className="mono">{q.id.slice(0, 8)}…</td>
                      <td>v{q.current_version}</td>
                      <td>{formatQuantity(q.quantity, q.unit)}</td>
                      <td>{formatMoney(q.unit_price, q.currency_code)}</td>
                      <td><strong>{formatMoney(q.total_amount, q.currency_code)}</strong></td>
                      <td><StatusBadge status={q.status} /></td>
                      <td>
                        {['submitted', 'revised'].includes(q.status) ? (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleAcceptQuote(q.id)}>
                            <CheckCircle2 size={14} aria-hidden="true" />
                            Accept Quote
                          </button>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'saved' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Saved Suppliers ({saved.length})</h2>
          {saved.length === 0 ? (
            <EmptyState title="No saved suppliers" description="Bookmark farms, FPOs, or exporters from /suppliers or listing detail pages." actionLabel="Browse Suppliers" actionHref="/suppliers" />
          ) : (
            <div className="stack-sm">
              {saved.map((s) => (
                <div key={s.id} className="kv-item row-between">
                  <div>
                    <strong>{s.supplier_name ?? s.supplier_organization_id}</strong>
                    {s.notes ? <div className="subtle">{s.notes}</div> : null}
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleRemoveSaved(s.id)}>Remove</button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'samples' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Sample Requests ({samples.length})</h2>
          {samples.length === 0 ? (
            <EmptyState title="No sample requests yet" description="Request a pre-shipment sample from any listing detail page." actionLabel="Open Catalog" actionHref="/catalog" />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>ID</th><th>Quantity</th><th>Notes</th><th>Status</th><th>Created</th></tr></thead>
                <tbody>
                  {samples.map((sp) => (
                    <tr key={sp.id}>
                      <td className="mono">{sp.id.slice(0, 8)}…</td>
                      <td>{formatQuantity(sp.quantity, sp.unit)}</td>
                      <td>{sp.notes ?? '—'}</td>
                      <td><StatusBadge status={sp.status} /></td>
                      <td>{formatDate(sp.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'history' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Procurement History (Manual Order Records)</h2>
          <div className="callout callout-info" style={{ fontSize: '0.86rem' }}>
            All orders are manual tracking records only. Farmer-to-World does not hold funds, process payments, or offer escrow.
          </div>
          {orders.length === 0 ? (
            <EmptyState title="No orders recorded yet" description="Accepting a submitted quote creates a manual order record here." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Order #</th><th>Crop</th><th>Qty</th><th>Total</th><th>Escrow</th><th>Status</th></tr></thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="mono"><strong>{o.order_number}</strong></td>
                      <td>{o.crop_name}</td>
                      <td>{formatQuantity(o.quantity, o.unit)}</td>
                      <td>{formatMoney(o.total_amount, o.currency_code)}</td>
                      <td><span className="badge badge-neutral">No (false)</span></td>
                      <td><StatusBadge status={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
      {tab === 'saved-searches' ? (
        <BuyerSavedSearchesPanel onNotice={setNotice} onError={setError} />
      ) : null}
    </WorkspaceShell>
  );
}

function BuyerSavedSearchesPanel({
  onNotice,
  onError,
}: {
  onNotice: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  const [items, setItems] = useState<SavedSearch[]>([]);
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [categorySlug, setCategorySlug] = useState('fresh-fruits');
  const [origin, setOrigin] = useState('IN');

  async function loadSearches() {
    try {
      const data = await apiRequest<SavedSearch[]>('/api/v1/saved-searches');
      setItems(Array.isArray(data) ? data : []);
    } catch {
      setItems([]);
    }
  }

  useEffect(() => {
    void loadSearches();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onNotice(null);
    onError(null);
    try {
      await apiRequest('/api/v1/saved-searches', {
        method: 'POST',
        body: {
          name: name.trim() || query.trim() || 'Saved Search',
          query: query.trim() || undefined,
          category_slug: categorySlug || undefined,
          origin_country: origin.trim().toUpperCase() || undefined,
        },
      });
      setName('');
      setQuery('');
      onNotice('Saved search added for trade alerts.');
      await loadSearches();
    } catch (err) {
      onError(err instanceof ApiError ? err.detail : 'Could not save search.');
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiRequest(`/api/v1/saved-searches/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      onError(err instanceof ApiError ? err.detail : 'Could not delete saved search.');
    }
  }

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <section className="card stack-md">
        <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Create Saved Search</h2>
        <form onSubmit={handleSave} className="form-stack">
          <div className="field"><label htmlFor="ss-name">Label</label><input id="ss-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Maharashtra G9 Banana" required /></div>
          <div className="field"><label htmlFor="ss-q">Keywords</label><input id="ss-q" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cavendish" /></div>
          <div className="form-grid-2">
            <div className="field"><label htmlFor="ss-cat">Category</label><select id="ss-cat" className="select" value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)}><option value="fresh-fruits">Fresh Fruits</option><option value="grains-rice">Grains &amp; Rice</option><option value="vegetables">Vegetables</option><option value="spices">Spices</option></select></div>
            <div className="field"><label htmlFor="ss-orig">Origin ISO</label><input id="ss-orig" className="input" maxLength={2} value={origin} onChange={(e) => setOrigin(e.target.value.toUpperCase())} /></div>
          </div>
          <button type="submit" className="btn btn-primary">Save Search</button>
        </form>
      </section>
      <section className="card stack-sm">
        <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Saved Searches ({items.length})</h2>
        {items.length === 0 ? (
          <EmptyState title="No saved searches yet" description="Save filters from here or via /catalog → Save this search." />
        ) : (
          items.map((s) => (
            <div key={s.id} className="kv-item row-between">
              <div>
                <strong>{s.name ?? s.query ?? 'Saved search'}</strong>
                <div className="subtle">
                  {[s.query, s.category_slug, s.origin_country].filter(Boolean).join(' · ') || 'All listings'}
                </div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleDelete(s.id)}>Remove</button>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

