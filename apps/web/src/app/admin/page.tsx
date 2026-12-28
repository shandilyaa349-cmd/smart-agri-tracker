'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  History,
  LayoutDashboard,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, formatDate, formatQuantity } from '@/lib/api';
import { AuthGate, EmptyState, ErrorState } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceShell } from '@/components/WorkspaceShell';
import type {
  AdminOverview,
  AuditLog,
  DisputeRecord,
  IntegrationStatusResponse,
  Listing,
  OfficialSource,
  RFQ,
  SupplierDirectoryItem,
  PaginatedResponse,
  UgcReport,
  VerificationRecord,
} from '@/lib/types';

export default function AdminWorkspacePage() {
  const { user, authLoading } = useApp();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [reports, setReports] = useState<UgcReport[]>([]);
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [verifications, setVerifications] = useState<VerificationRecord[]>([]);
  const [sources, setSources] = useState<OfficialSource[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierDirectoryItem[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatusResponse | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Verification form
  const [verEntityType, setVerEntityType] = useState('organization');
  const [verEntityId, setVerEntityId] = useState('');
  const [verCheckType, setVerCheckType] = useState('identity_review');
  const [verSource, setVerSource] = useState('Manual moderator review');
  const [verScope, setVerScope] = useState('Basic contact & business listing check');
  const [verOutcome, setVerOutcome] = useState<'pending' | 'verified' | 'failed' | 'expired'>('verified');

  const isPrivileged = Boolean(user?.roles?.includes('admin') || user?.roles?.includes('moderator'));

  async function loadAll() {
    if (!user || !isPrivileged) return;
    setError(null);
    const [ov, lRes, rRes, rpRes, dpRes, vRes, sRes, alRes, supRes, intRes] = await Promise.allSettled([
      apiRequest<AdminOverview>('/api/v1/admin/overview'),
      apiRequest<Listing[]>('/api/v1/admin/listings', { query: { status: 'pending_review' } }),
      apiRequest<RFQ[]>('/api/v1/admin/rfqs', { query: { status: 'pending_review' } }),
      apiRequest<UgcReport[]>('/api/v1/admin/reports', { query: { status: 'open' } }),
      apiRequest<DisputeRecord[]>('/api/v1/disputes'),
      apiRequest<VerificationRecord[]>('/api/v1/verifications'),
      apiRequest<OfficialSource[]>('/api/v1/sources', { auth: false }),
      apiRequest<AuditLog[]>('/api/v1/admin/audit-logs'),
      apiRequest<PaginatedResponse<SupplierDirectoryItem>>('/api/v1/suppliers', { auth: false, query: { limit: 100 } }),
      apiRequest<IntegrationStatusResponse>('/api/v1/integration-status'),
    ]);
    if (ov.status === 'fulfilled') setOverview(ov.value);
    if (lRes.status === 'fulfilled') setListings(lRes.value);
    if (rRes.status === 'fulfilled') setRfqs(rRes.value);
    if (rpRes.status === 'fulfilled') setReports(rpRes.value);
    if (dpRes.status === 'fulfilled' && Array.isArray(dpRes.value)) setDisputes(dpRes.value);
    if (vRes.status === 'fulfilled' && Array.isArray(vRes.value)) setVerifications(vRes.value);
    if (sRes.status === 'fulfilled' && Array.isArray(sRes.value)) setSources(sRes.value);
    if (alRes.status === 'fulfilled') setAuditLogs(alRes.value);
    if (supRes.status === 'fulfilled') setSuppliers(supRes.value.items ?? []);
    if (intRes.status === 'fulfilled') setIntegrations(intRes.value);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isPrivileged]);

  if (authLoading) return <div className="container page-shell"><div className="skeleton" style={{ height: 220 }} /></div>;
  if (!user) return <AuthGate roleLabel="Admin & Moderation Console" />;
  if (!isPrivileged) {
    return (
      <div className="container page-shell">
        <div className="callout callout-danger">
          <div>
            <p className="callout-title">Restricted console</p>
            <p style={{ margin: 0 }}>Moderator or Admin role required. Your roles: {user.roles.join(', ') || 'none'}.</p>
          </div>
        </div>
      </div>
    );
  }

  async function decideListing(id: string, decision: 'approved' | 'rejected') {
    try {
      await apiRequest(`/api/v1/admin/listings/${encodeURIComponent(id)}/decision`, {
        method: 'POST',
        body: { decision, notes: `Reviewed via web admin console (${decision}).` },
      });
      setNotice(`Listing marked ${decision}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Moderation decision failed.');
    }
  }

  async function decideRfq(id: string, decision: 'approved' | 'rejected') {
    try {
      await apiRequest(`/api/v1/admin/rfqs/${encodeURIComponent(id)}/decision`, {
        method: 'POST',
        body: { decision, notes: `Reviewed via web admin console (${decision}).` },
      });
      setNotice(`RFQ marked ${decision}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'RFQ moderation decision failed.');
    }
  }

  async function decideReport(id: string, status: 'resolved' | 'dismissed') {
    try {
      await apiRequest(`/api/v1/admin/reports/${encodeURIComponent(id)}/decision`, {
        method: 'POST',
        body: { status, resolution_notes: `Closed via admin console (${status}).` },
      });
      setNotice(`Report marked ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Report update failed.');
    }
  }

  async function decideDispute(id: string, status: 'under_review' | 'resolved' | 'closed') {
    try {
      await apiRequest(`/api/v1/disputes/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { status, resolution_notes: `Updated by moderator (${status}).` },
      });
      setNotice(`Dispute updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Dispute update failed.');
    }
  }

  async function handleAddVerification(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/verifications', {
        method: 'POST',
        body: {
          entity_type: verEntityType,
          entity_id: verEntityId.trim(),
          check_type: verCheckType.trim(),
          source_name: verSource.trim(),
          scope: verScope.trim(),
          outcome: verOutcome,
        },
      });
      setVerEntityId('');
      setNotice('Independent verification record added (is_official_government_endorsement: false).');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not create verification record.');
    }
  }

  function renderIntVal(val: unknown): string {
    if (!val) return 'local / disabled';
    if (typeof val === 'string') return val;
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  }

  return (
    <WorkspaceShell
      roleTag="Admin"
      title="Admin & Moderation Console"
      subtitle="Moderate pending listings, RFQs, UGC reports, and disputes; inspect organizations, verifications, official sources, compliance rules, live integration status, analytics, and audit logs."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={16} aria-hidden="true" /> },
        { id: 'moderation', label: 'Moderation Queue', icon: <ShieldAlert size={16} aria-hidden="true" /> },
        { id: 'orgs', label: 'Users & Orgs Review', icon: <Users size={16} aria-hidden="true" /> },
        { id: 'verifications', label: 'Verifications', icon: <ShieldCheck size={16} aria-hidden="true" /> },
        { id: 'sources', label: 'Source Registry', icon: <BookOpen size={16} aria-hidden="true" /> },
        { id: 'rules', label: 'Compliance Rules', icon: <Scale size={16} aria-hidden="true" /> },
        { id: 'integrations', label: 'Integration Status', icon: <Activity size={16} aria-hidden="true" /> },
        { id: 'analytics', label: 'Analytics', icon: <BarChart3 size={16} aria-hidden="true" /> },
        { id: 'audit', label: 'Audit Logs', icon: <History size={16} aria-hidden="true" /> },
      ]}
    >
      {error ? <ErrorState message={error} onRetry={() => void loadAll()} /> : null}
      {notice ? <div className="callout callout-ok" role="status">{notice}</div> : null}

      {tab === 'overview' ? (
        <div className="grid-3">
          <div className="card"><div className="metric-label">Pending Listings</div><div className="metric-value">{overview?.pending_listings ?? listings.length}</div></div>
          <div className="card"><div className="metric-label">Pending RFQs</div><div className="metric-value">{overview?.pending_rfqs ?? rfqs.length}</div></div>
          <div className="card"><div className="metric-label">Open UGC Reports</div><div className="metric-value">{overview?.open_reports ?? reports.length}</div></div>
          <div className="card"><div className="metric-label">Total Users</div><div className="metric-value">{overview?.total_users ?? '—'}</div></div>
          <div className="card"><div className="metric-label">Organizations</div><div className="metric-value">{overview?.total_organizations ?? '—'}</div></div>
          <div className="card"><div className="metric-label">Manual Orders</div><div className="metric-value">{overview?.total_orders ?? '—'}</div></div>
        </div>
      ) : null}

      {tab === 'moderation' ? (
        <div className="stack-lg">
          <section className="card stack-sm">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Pending Listings ({listings.length})</h2>
            {listings.length === 0 ? <p className="subtle" style={{ margin: 0 }}>No listings awaiting review.</p> : (
              listings.map((l) => (
                <div key={l.id} className="kv-item row-between">
                  <div><strong>{l.title}</strong><div className="subtle">{l.crop_name} · {formatQuantity(l.available_quantity, l.unit)} · {l.seller_name}</div></div>
                  <div className="row-wrap">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void decideListing(l.id, 'approved')}>Approve</button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => void decideListing(l.id, 'rejected')}>Reject</button>
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="card stack-sm">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Pending Buyer RFQs ({rfqs.length})</h2>
            {rfqs.length === 0 ? <p className="subtle" style={{ margin: 0 }}>No RFQs awaiting review.</p> : (
              rfqs.map((r) => (
                <div key={r.id} className="kv-item row-between">
                  <div><strong>{r.title}</strong><div className="subtle">{r.crop_name} · {formatQuantity(r.quantity_required, r.unit)} · Dest {r.destination_country}</div></div>
                  <div className="row-wrap">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void decideRfq(r.id, 'approved')}>Approve</button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => void decideRfq(r.id, 'rejected')}>Reject</button>
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="card stack-sm">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Open UGC Reports ({reports.length})</h2>
            {reports.length === 0 ? <p className="subtle" style={{ margin: 0 }}>No open abuse reports.</p> : (
              reports.map((rp) => (
                <div key={rp.id} className="kv-item row-between">
                  <div><strong>{rp.target_type}: {rp.reason}</strong><div className="subtle">{rp.details ?? 'No extra details'}</div></div>
                  <div className="row-wrap">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void decideReport(rp.id, 'resolved')}>Resolve</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void decideReport(rp.id, 'dismissed')}>Dismiss</button>
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="card stack-sm">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Order Disputes Queue (SCR-087 · {disputes.length})</h2>
            {disputes.length === 0 ? <p className="subtle" style={{ margin: 0 }}>No disputes recorded.</p> : (
              disputes.map((d) => (
                <div key={d.id} className="kv-item row-between">
                  <div><strong>{d.reason}</strong><div className="subtle">{d.description}</div></div>
                  <div className="row-wrap">
                    <StatusBadge status={d.status} />
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void decideDispute(d.id, 'under_review')}>Review</button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void decideDispute(d.id, 'resolved')}>Resolve</button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      ) : null}

      {tab === 'orgs' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Organizations &amp; Suppliers Review (SCR-083)</h2>
          <p className="subtle" style={{ margin: 0 }}>Directory overview from live PostgreSQL. Full external KYC integration is deferred.</p>
          {suppliers.length === 0 ? (
            <EmptyState title="No public organizations listed" description="Organizations appear here as they register and publish." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Name</th><th>Type</th><th>Country</th><th>Listings</th><th>Verification</th></tr></thead>
                <tbody>
                  {suppliers.map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.name}</strong>{s.is_synthetic ? ' (Synthetic)' : ''}</td>
                      <td>{s.org_type}</td>
                      <td>{s.country_code}</td>
                      <td>{s.listing_count}</td>
                      <td><StatusBadge status={s.verification_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'verifications' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Record Independent Verification</h2>
            <form onSubmit={handleAddVerification} className="form-stack">
              <div className="form-grid-2">
                <div className="field"><label htmlFor="v-et">Entity type</label><select id="v-et" className="select" value={verEntityType} onChange={(e) => setVerEntityType(e.target.value)}><option value="organization">Organization</option><option value="lot">Crop Lot</option><option value="listing">Listing</option></select></div>
                <div className="field"><label htmlFor="v-eid">Entity ID</label><input id="v-eid" className="input" value={verEntityId} onChange={(e) => setVerEntityId(e.target.value)} required /></div>
              </div>
              <div className="form-grid-2">
                <div className="field"><label htmlFor="v-ct">Check type</label><input id="v-ct" className="input" value={verCheckType} onChange={(e) => setVerCheckType(e.target.value)} required /></div>
                <div className="field"><label htmlFor="v-out">Outcome</label><select id="v-out" className="select" value={verOutcome} onChange={(e) => setVerOutcome(e.target.value as typeof verOutcome)}><option value="verified">Verified</option><option value="pending">Pending</option><option value="failed">Failed</option><option value="expired">Expired</option></select></div>
              </div>
              <div className="field"><label htmlFor="v-src">Source name</label><input id="v-src" className="input" value={verSource} onChange={(e) => setVerSource(e.target.value)} required /></div>
              <div className="field"><label htmlFor="v-scp">Scope</label><input id="v-scp" className="input" value={verScope} onChange={(e) => setVerScope(e.target.value)} required /></div>
              <button type="submit" className="btn btn-primary">Save Verification Record</button>
            </form>
          </section>

          <div className="card stack-sm">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Recorded Checks ({verifications.length})</h2>
            {verifications.length === 0 ? (
              <EmptyState title="No verification records yet" description="Independent checks include source, scope, checked date, and expiry." />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Entity</th><th>Check Type</th><th>Source</th><th>Outcome</th></tr></thead>
                  <tbody>
                    {verifications.map((v) => (
                      <tr key={v.id}>
                        <td>{v.entity_type}</td>
                        <td>{v.check_type}</td>
                        <td>{v.source_name}</td>
                        <td><StatusBadge status={v.outcome} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tab === 'sources' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Official Source Registry ({sources.length})</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Code</th><th>Name</th><th>Category</th><th>Scope</th><th>URL</th></tr></thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.code}</strong></td>
                    <td>{s.name}</td>
                    <td>{s.category}</td>
                    <td>{s.country_scope}</td>
                    <td><a href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'rules' ? (
        <div className="card stack-md">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Platform Compliance &amp; Safety Rules (SCR-088)</h2>
          <p className="subtle" style={{ margin: 0 }}>Reference view of active automated safeguards. Dynamic rule editing UI is deferred post-pilot.</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Rule</th><th>Enforcement Layer</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td>No escrow / no payment custody</td><td>Order schema (<code>is_escrow: false</code>) &amp; UI notices</td><td><StatusBadge status="active" label="Enforced" /></td></tr>
                <tr><td>Consent-backed FPO pooling</td><td>DB transaction (<code>consent_given == true</code>)</td><td><StatusBadge status="active" label="Enforced" /></td></tr>
                <tr><td>Anti-oversell stock reservation</td><td>Row-locked transaction + ledger</td><td><StatusBadge status="active" label="Enforced" /></td></tr>
                <tr><td>Upload magic-byte &amp; 10 MB validation</td><td><code>POST /api/v1/documents/upload</code></td><td><StatusBadge status="active" label="Enforced" /></td></tr>
                <tr><td>No silent localhost fallback in prod</td><td>Web &amp; Mobile API client guards</td><td><StatusBadge status="active" label="Enforced" /></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'integrations' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Honest Live Integration Status (SCR-090)</h2>
          {integrations ? (
            <pre style={{ margin: 0, padding: 14, borderRadius: 10, background: 'var(--bg-subtle)', fontSize: '0.84rem' }}>
              {JSON.stringify(integrations, null, 2)}
            </pre>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Integration</th><th>Mode / Status</th></tr></thead>
                <tbody>
                  <tr><td>Email / Reset / Invites</td><td><code>{renderIntVal(null)}</code> (backend Stage 3 adapter pending restart)</td></tr>
                  <tr><td>Binary Document Storage</td><td>Local private / S3-compatible adapter</td></tr>
                  <tr><td>Rate Limiting</td><td>Redis (when <code>REDIS_URL</code> set) / in-memory fallback</td></tr>
                  <tr><td>Trade Intelligence (8 modules)</td><td><code>deterministic-local</code> (no paid AI API)</td></tr>
                  <tr><td>Payment Custody / Escrow</td><td>Disabled by design</td></tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'analytics' ? (
        <div className="card stack-md">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Honest Pre-Launch Platform Counts (SCR-091)</h2>
          <p className="subtle" style={{ margin: 0 }}>Zero fabricated revenue or growth charts. Counts reflect exact live database rows only (including labeled Synthetic fixtures).</p>
          <div className="grid-3">
            <div className="kv-item"><div className="kv-label">Users</div><div className="kv-value">{overview?.total_users ?? 0}</div></div>
            <div className="kv-item"><div className="kv-label">Organizations</div><div className="kv-value">{overview?.total_organizations ?? 0}</div></div>
            <div className="kv-item"><div className="kv-label">Orders (Manual)</div><div className="kv-value">{overview?.total_orders ?? 0}</div></div>
            <div className="kv-item"><div className="kv-label">Pending Listings</div><div className="kv-value">{overview?.pending_listings ?? listings.length}</div></div>
            <div className="kv-item"><div className="kv-label">Pending RFQs</div><div className="kv-value">{overview?.pending_rfqs ?? rfqs.length}</div></div>
            <div className="kv-item"><div className="kv-label">Official Sources</div><div className="kv-value">{sources.length}</div></div>
          </div>
        </div>
      ) : null}

      {tab === 'audit' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Audit Logs ({auditLogs.length})</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Action</th><th>Entity</th><th>Summary</th><th>Timestamp</th></tr></thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td className="mono">{a.action}</td>
                    <td>{a.entity_type}</td>
                    <td>{a.summary ?? '—'}</td>
                    <td>{formatDate(a.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </WorkspaceShell>
  );
}
