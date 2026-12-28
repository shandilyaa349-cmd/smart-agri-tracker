'use client';

import React, { useEffect, useState } from 'react';
import {
  ClipboardCheck,
  LayoutDashboard,
  Layers,
  Package,
  Scale,
  Users,
} from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, formatDate, formatMoney, formatQuantity } from '@/lib/api';
import { AuthGate, EmptyState, ErrorState } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceShell } from '@/components/WorkspaceShell';
import type {
  CollectionRecord,
  InspectionRecord,
  OrganizationMember,
  PooledLot,
} from '@/lib/types';

export default function FpoWorkspacePage() {
  const { user, authLoading, primaryOrgId } = useApp();
  const [tab, setTab] = useState('dashboard');
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [pools, setPools] = useState<PooledLot[]>([]);
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [inspections, setInspections] = useState<InspectionRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Pool creation
  const [poolTitle, setPoolTitle] = useState('');
  const [poolCrop, setPoolCrop] = useState('Banana');
  const [poolVariety, setPoolVariety] = useState('G9 Cavendish');
  const [poolGrade, setPoolGrade] = useState('Export A');
  const [poolTarget, setPoolTarget] = useState('20');

  // Contribution form
  const [contribPoolId, setContribPoolId] = useState('');
  const [contribLotId, setContribLotId] = useState('');
  const [contribQty, setContribQty] = useState('5');
  const [consentChecked, setConsentChecked] = useState(false);

  // Collection form
  const [centerName, setCenterName] = useState('Jalgaon Collection Center');
  const [measuredWeight, setMeasuredWeight] = useState('5');
  const [crateCount, setCrateCount] = useState('380');

  // Inspection form
  const [inspectorName, setInspectorName] = useState('');
  const [gradeAssigned, setGradeAssigned] = useState('Export A');
  const [passed, setPassed] = useState(true);

  async function loadAll() {
    if (!user) return;
    setError(null);
    const [pRes, cRes, iRes] = await Promise.allSettled([
      apiRequest<PooledLot[]>('/api/v1/pooled-lots'),
      apiRequest<CollectionRecord[]>('/api/v1/collections'),
      apiRequest<InspectionRecord[]>('/api/v1/inspections'),
    ]);
    if (pRes.status === 'fulfilled') setPools(pRes.value);
    if (cRes.status === 'fulfilled' && Array.isArray(cRes.value)) setCollections(cRes.value);
    if (iRes.status === 'fulfilled' && Array.isArray(iRes.value)) setInspections(iRes.value);

    if (primaryOrgId) {
      try {
        const m = await apiRequest<OrganizationMember[]>(`/api/v1/organizations/${encodeURIComponent(primaryOrgId)}/members`);
        setMembers(m);
      } catch {
        setMembers([]);
      }
    }
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, primaryOrgId]);

  if (authLoading) return <div className="container page-shell"><div className="skeleton" style={{ height: 220 }} /></div>;
  if (!user) return <AuthGate roleLabel="FPO Workspace" />;

  async function handleCreatePool(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryOrgId) {
      setError('Create an FPO organization in Settings first.');
      return;
    }
    setNotice(null);
    setError(null);
    try {
      const created = await apiRequest<PooledLot>('/api/v1/pooled-lots', {
        method: 'POST',
        body: {
          organization_id: primaryOrgId,
          title: poolTitle.trim(),
          crop_name: poolCrop.trim(),
          variety: poolVariety.trim() || undefined,
          category_slug: 'fresh-fruits',
          grade: poolGrade.trim(),
          unit: 'mt',
          target_quantity: Number(poolTarget),
          currency_code: 'USD',
        },
      });
      setPoolTitle('');
      setNotice(`Created pooled lot "${created.title}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not create pooled lot.');
    }
  }

  async function handleAddContribution(e: React.FormEvent) {
    e.preventDefault();
    if (!consentChecked) {
      setError('Explicit member consent is required before pooling a lot.');
      return;
    }
    setNotice(null);
    setError(null);
    try {
      await apiRequest(`/api/v1/pooled-lots/${encodeURIComponent(contribPoolId)}/contributions`, {
        method: 'POST',
        body: {
          lot_id: contribLotId.trim(),
          quantity: Number(contribQty),
          consent_given: true,
        },
      });
      setNotice('Member contribution added with transactional anti-oversell verification.');
      setContribLotId('');
      setConsentChecked(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Contribution rejected (check tenant ownership, consent, or available stock).');
    }
  }

  async function handleLogCollection(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryOrgId) return;
    setNotice(null);
    try {
      await apiRequest('/api/v1/collections', {
        method: 'POST',
        body: {
          organization_id: primaryOrgId,
          center_name: centerName.trim(),
          measured_weight: Number(measuredWeight),
          unit: 'mt',
          crate_count: crateCount ? Number(crateCount) : undefined,
        },
      });
      setNotice('Collection center weight logged.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not log collection.');
    }
  }

  async function handleLogInspection(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryOrgId) return;
    setNotice(null);
    try {
      await apiRequest('/api/v1/inspections', {
        method: 'POST',
        body: {
          organization_id: primaryOrgId,
          inspector_name: inspectorName.trim(),
          grade_assigned: gradeAssigned.trim(),
          passed,
        },
      });
      setInspectorName('');
      setNotice('Grading inspection recorded.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not record inspection.');
    }
  }

  const totalPooledMt = pools.reduce((acc, p) => acc + Number(p.total_quantity || 0), 0);

  return (
    <WorkspaceShell
      roleTag="FPO"
      title="FPO Aggregation Workspace"
      subtitle="Manage smallholder members, consent-backed lot pooling (transactional anti-oversell), collection weights, grading, and ledger reconciliation."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={16} aria-hidden="true" /> },
        { id: 'members', label: 'Members', icon: <Users size={16} aria-hidden="true" /> },
        { id: 'pooling', label: 'Lot Approval & Pooling', icon: <Layers size={16} aria-hidden="true" /> },
        { id: 'collections', label: 'Collections & Grading', icon: <ClipboardCheck size={16} aria-hidden="true" /> },
        { id: 'catalog', label: 'Aggregated Catalog', icon: <Package size={16} aria-hidden="true" /> },
        { id: 'ledger', label: 'Member Ledger', icon: <Scale size={16} aria-hidden="true" /> },
      ]}
    >
      {error ? <ErrorState message={error} onRetry={() => void loadAll()} /> : null}
      {notice ? <div className="callout callout-ok" role="status">{notice}</div> : null}

      {tab === 'dashboard' ? (
        <div className="grid-4">
          <div className="card"><div className="metric-label">Members</div><div className="metric-value">{members.length}</div></div>
          <div className="card"><div className="metric-label">Pooled Lots</div><div className="metric-value">{pools.length}</div></div>
          <div className="card"><div className="metric-label">Total Pooled (MT)</div><div className="metric-value">{totalPooledMt.toFixed(1)}</div></div>
          <div className="card"><div className="metric-label">Collections</div><div className="metric-value">{collections.length}</div></div>
        </div>
      ) : null}

      {tab === 'members' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Invite Member (Double Opt-In · SCR-046)</h2>
            <p className="subtle" style={{ margin: 0 }}>
              Sends an invitation token via the configured email adapter (<code>smtp</code> or <code>local_dev_no_smtp</code>). New members join only after explicit acceptance.
            </p>
            <FpoInviteForm primaryOrgId={primaryOrgId} onNotice={setNotice} onError={setError} />
          </section>
          <div className="card stack-sm">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Organization Members ({members.length})</h2>
            {members.length === 0 ? (
              <EmptyState title="No members returned" description="Verify your primary organization in Settings to view member roles." />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m.id}>
                        <td><strong>{m.full_name}</strong></td>
                        <td>{m.email}</td>
                        <td><span className="badge badge-info">{m.role}</span></td>
                        <td>{formatDate(m.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tab === 'pooling' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Create Pooled Lot</h2>
            <form onSubmit={handleCreatePool} className="form-stack">
              <div className="field">
                <label htmlFor="pl-title">Pool title</label>
                <input id="pl-title" className="input" value={poolTitle} onChange={(e) => setPoolTitle(e.target.value)} required placeholder="e.g. Maharashtra G9 Banana Pool (20 MT)" />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="pl-crop">Crop</label>
                  <input id="pl-crop" className="input" value={poolCrop} onChange={(e) => setPoolCrop(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="pl-var">Variety</label>
                  <input id="pl-var" className="input" value={poolVariety} onChange={(e) => setPoolVariety(e.target.value)} />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="pl-grade">Grade</label>
                  <input id="pl-grade" className="input" value={poolGrade} onChange={(e) => setPoolGrade(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="pl-target">Target MT</label>
                  <input id="pl-target" className="input" type="number" step="0.1" value={poolTarget} onChange={(e) => setPoolTarget(e.target.value)} />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Create Pooled Lot</button>
            </form>
          </section>

          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Add Member Lot Contribution</h2>
            <p className="subtle" style={{ margin: 0 }}>Backend enforces explicit consent AND transactional anti-oversell checks.</p>
            <form onSubmit={handleAddContribution} className="form-stack">
              <div className="field">
                <label htmlFor="ct-pool">Select pooled lot</label>
                <select id="ct-pool" className="select" value={contribPoolId} onChange={(e) => setContribPoolId(e.target.value)} required>
                  <option value="">Choose pool…</option>
                  {pools.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.total_quantity} {p.unit})</option>)}
                </select>
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="ct-lot">Member Lot ID</label>
                  <input id="ct-lot" className="input" value={contribLotId} onChange={(e) => setContribLotId(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="ct-qty">Quantity (MT)</label>
                  <input id="ct-qty" className="input" type="number" step="0.01" min="0.01" value={contribQty} onChange={(e) => setContribQty(e.target.value)} required />
                </div>
              </div>
              <label className="row-wrap" style={{ cursor: 'pointer', fontSize: '0.88rem' }}>
                <input type="checkbox" checked={consentChecked} onChange={(e) => setConsentChecked(e.target.checked)} style={{ width: 20, height: 20 }} />
                <span>Explicit farmer consent recorded for this pooling allocation.</span>
              </label>
              <button type="submit" className="btn btn-primary">Allocate to Pool</button>
            </form>
          </section>
        </div>
      ) : null}

      {tab === 'collections' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Log Collection Weight</h2>
            <form onSubmit={handleLogCollection} className="form-stack">
              <div className="field">
                <label htmlFor="col-ctr">Collection center</label>
                <input id="col-ctr" className="input" value={centerName} onChange={(e) => setCenterName(e.target.value)} required />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="col-wt">Measured weight (MT)</label>
                  <input id="col-wt" className="input" type="number" step="0.01" value={measuredWeight} onChange={(e) => setMeasuredWeight(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="col-cr">Crate count</label>
                  <input id="col-cr" className="input" type="number" value={crateCount} onChange={(e) => setCrateCount(e.target.value)} />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Save Collection</button>
            </form>
            {collections.length > 0 ? (
              <div className="stack-sm">
                {collections.map((c) => (
                  <div key={c.id} className="kv-item">
                    <strong>{c.center_name}</strong>
                    <div className="subtle">{formatQuantity(c.measured_weight, c.unit)}{c.crate_count ? ` · ${c.crate_count} crates` : ''}</div>
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Log Grading Inspection</h2>
            <form onSubmit={handleLogInspection} className="form-stack">
              <div className="field">
                <label htmlFor="ins-name">Inspector name</label>
                <input id="ins-name" className="input" value={inspectorName} onChange={(e) => setInspectorName(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="ins-grade">Grade assigned</label>
                <input id="ins-grade" className="input" value={gradeAssigned} onChange={(e) => setGradeAssigned(e.target.value)} required />
              </div>
              <label className="row-wrap" style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={passed} onChange={(e) => setPassed(e.target.checked)} style={{ width: 20, height: 20 }} />
                <span>Passed quality grading</span>
              </label>
              <button type="submit" className="btn btn-secondary">Record Inspection</button>
            </form>
            {inspections.length > 0 ? (
              <div className="stack-sm">
                {inspections.map((i) => (
                  <div key={i.id} className="kv-item row-between">
                    <div><strong>{i.inspector_name}</strong><div className="subtle">Grade: {i.grade_assigned}</div></div>
                    <StatusBadge status={i.passed ? 'passed' : 'failed'} />
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {tab === 'catalog' || tab === 'ledger' ? (
        <div className="stack-md">
          {pools.length === 0 ? (
            <EmptyState title="No pooled lots yet" description="Create a pooled lot under Lot Approval & Pooling." actionLabel="Create Pool" onAction={() => setTab('pooling')} />
          ) : (
            pools.map((p) => (
              <article key={p.id} className="card stack-sm">
                <div className="row-between">
                  <div>
                    <h3 className="card-title">{p.title}</h3>
                    <p className="subtle" style={{ margin: 0 }}>{p.crop_name} {p.variety ?? ''} · Grade {p.grade}</p>
                  </div>
                  <div className="row-wrap">
                    {p.is_synthetic ? <span className="badge badge-warn">Synthetic</span> : null}
                    <StatusBadge status={p.status} />
                  </div>
                </div>
                <div className="kv-grid">
                  <div className="kv-item"><div className="kv-label">Pooled Total</div><div className="kv-value">{formatQuantity(p.total_quantity, p.unit)}</div></div>
                  <div className="kv-item"><div className="kv-label">Target</div><div className="kv-value">{p.target_quantity ? formatQuantity(p.target_quantity, p.unit) : '—'}</div></div>
                  <div className="kv-item"><div className="kv-label">Contributors</div><div className="kv-value">{p.contribution_count}</div></div>
                  <div className="kv-item"><div className="kv-label">Target Price</div><div className="kv-value">{formatMoney(p.target_price_per_unit, p.currency_code)}</div></div>
                </div>
                {p.contributions && p.contributions.length > 0 ? (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Lot</th><th>Qty</th><th>Consent</th><th>Agreed Rate</th><th>Status</th></tr></thead>
                      <tbody>
                        {p.contributions.map((c) => (
                          <tr key={c.id}>
                            <td className="mono">{c.lot_id.slice(0, 8)}…</td>
                            <td>{formatQuantity(c.quantity, c.unit)}</td>
                            <td><StatusBadge status={c.consent_given ? 'verified' : 'pending'} label={c.consent_given ? 'Consented' : 'Missing'} /></td>
                            <td>{formatMoney(c.agreed_farmer_rate, c.currency_code)}</td>
                            <td><StatusBadge status={c.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </article>
            ))
          )}
        </div>
      ) : null}
    </WorkspaceShell>
  );
}

function FpoInviteForm({
  primaryOrgId,
  onNotice,
  onError,
}: {
  primaryOrgId: string | null;
  onNotice: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'farmer' | 'fpo_manager' | 'buyer' | 'exporter'>('farmer');
  const [busy, setBusy] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryOrgId) {
      onError('Create an FPO organization in Settings first.');
      return;
    }
    setBusy(true);
    setDevToken(null);
    onNotice(null);
    onError(null);
    try {
      const res = await apiRequest<{ message?: string; status?: string; adapter?: string; dev_token?: string }>(
        `/api/v1/organizations/${encodeURIComponent(primaryOrgId)}/invites`,
        {
          method: 'POST',
          body: { email: inviteEmail.trim(), role: inviteRole },
        }
      );
      setInviteEmail('');
      if (res.dev_token) setDevToken(res.dev_token);
      onNotice(res.message ?? `Invitation recorded (${res.adapter ?? res.status ?? 'ok'}). Recipient must explicitly accept.`);
    } catch (err) {
      onError(err instanceof ApiError ? err.detail : 'Could not send organization invite.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleInvite} className="form-stack">
      <div className="field">
        <label htmlFor="fpo-inv-email">Member email</label>
        <input id="fpo-inv-email" className="input" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} required placeholder="grower@example.com" />
      </div>
      <div className="field">
        <label htmlFor="fpo-inv-role">Role</label>
        <select id="fpo-inv-role" className="select" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as typeof inviteRole)}>
          <option value="farmer">Farmer / Member Grower</option>
          <option value="fpo_manager">FPO Manager</option>
          <option value="exporter">Exporter</option>
        </select>
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Sending…' : 'Send Double-Opt-In Invite'}
      </button>
      {devToken ? (
        <div className="callout callout-info stack-sm" style={{ padding: '10px 12px', fontSize: '0.82rem' }}>
          <span>Local dev invite token (never shown in prod):</span>
          <code style={{ wordBreak: 'break-all' }}>{devToken}</code>
        </div>
      ) : null}
    </form>
  );
}

