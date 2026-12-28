'use client';

import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  FlaskConical,
  LayoutDashboard,
  Plus,
  Truck,
  UserCheck,
  Warehouse,
} from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, formatDate } from '@/lib/api';
import { AuthGate, EmptyState, ErrorState } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceShell } from '@/components/WorkspaceShell';
import type { PartnerJob } from '@/lib/types';

export default function PartnersWorkspacePage() {
  const { user, authLoading, primaryOrgId } = useApp();
  const [tab, setTab] = useState('dashboard');
  const [jobs, setJobs] = useState<PartnerJob[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [jobType, setJobType] = useState<'freight' | 'warehouse' | 'lab_inspection' | 'packhouse'>('freight');
  const [providerName, setProviderName] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [notes, setNotes] = useState('');

  async function loadJobs() {
    if (!user) return;
    setError(null);
    try {
      const data = await apiRequest<PartnerJob[]>('/api/v1/partners/jobs');
      setJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load partner jobs.');
    }
  }

  useEffect(() => {
    void loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (authLoading) return <div className="container page-shell"><div className="skeleton" style={{ height: 200 }} /></div>;
  if (!user) return <AuthGate roleLabel="Service Partners Workspace" />;

  async function handleCreateJob(e: React.FormEvent, forcedType?: typeof jobType) {
    e.preventDefault();
    if (!primaryOrgId) {
      setError('Create an organization in Settings first.');
      return;
    }
    setNotice(null);
    setError(null);
    try {
      await apiRequest('/api/v1/partners/jobs', {
        method: 'POST',
        body: {
          organization_id: primaryOrgId,
          job_type: forcedType ?? jobType,
          provider_name: providerName.trim(),
          scheduled_date: scheduledDate || undefined,
          notes: notes.trim() || undefined,
        },
      });
      setProviderName('');
      setNotes('');
      setNotice('Service partner job recorded (manual coordination only — no live carrier API).');
      await loadJobs();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not create partner job.');
    }
  }

  const freightJobs = jobs.filter((j) => j.job_type === 'freight');
  const warehouseJobs = jobs.filter((j) => j.job_type === 'warehouse' || j.job_type === 'packhouse');
  const labJobs = jobs.filter((j) => j.job_type === 'lab_inspection');

  function renderJobTable(list: PartnerJob[], emptyTitle: string) {
    if (list.length === 0) {
      return <EmptyState title={emptyTitle} description="Create a manual coordination record using the form above." />;
    }
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Type</th><th>Provider</th><th>Scheduled</th><th>Status</th><th>Notes</th></tr></thead>
          <tbody>
            {list.map((j) => (
              <tr key={j.id}>
                <td><span className="badge badge-info">{j.job_type.replace(/_/g, ' ')}</span></td>
                <td><strong>{j.provider_name}</strong></td>
                <td>{formatDate(j.scheduled_date)}</td>
                <td><StatusBadge status={j.status} /></td>
                <td>{j.notes ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <WorkspaceShell
      roleTag="Partners"
      title="Service Partners Workspace"
      subtitle="Manual logistics, cold-storage warehouse, packhouse, and lab inspection coordination (SCR-076–SCR-081). Zero live carrier GPS or fake quotes."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: 'dashboard', label: 'Overview', icon: <LayoutDashboard size={16} aria-hidden="true" /> },
        { id: 'freight', label: 'Freight Requests', icon: <Truck size={16} aria-hidden="true" /> },
        { id: 'warehouse', label: 'Warehouse & Cold Chain', icon: <Warehouse size={16} aria-hidden="true" /> },
        { id: 'lab', label: 'Lab & Inspections', icon: <FlaskConical size={16} aria-hidden="true" /> },
        { id: 'jobs', label: 'All Jobs', icon: <Briefcase size={16} aria-hidden="true" /> },
        { id: 'profile', label: 'Service Profile', icon: <UserCheck size={16} aria-hidden="true" /> },
      ]}
    >
      {error ? <ErrorState message={error} onRetry={() => void loadJobs()} /> : null}
      {notice ? <div className="callout callout-ok" role="status">{notice}</div> : null}

      {tab === 'dashboard' ? (
        <div className="stack-lg">
          <div className="grid-4">
            <div className="card"><div className="metric-label">Total Jobs</div><div className="metric-value">{jobs.length}</div></div>
            <div className="card"><div className="metric-label">Freight</div><div className="metric-value">{freightJobs.length}</div></div>
            <div className="card"><div className="metric-label">Warehouse / Packhouse</div><div className="metric-value">{warehouseJobs.length}</div></div>
            <div className="card"><div className="metric-label">Lab / Inspection</div><div className="metric-value">{labJobs.length}</div></div>
          </div>
          <div className="callout callout-info">
            <div>
              <strong>Honest tracking mode:</strong> Service partner jobs are manual coordination records only. No third-party carrier rate APIs, cold-chain IoT sensors, or automated booking charges are connected.
            </div>
          </div>
          <section className="card stack-md" style={{ maxWidth: 560 }}>
            <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Plus size={18} aria-hidden="true" />
              Create Partner Job
            </h2>
            <form onSubmit={(e) => void handleCreateJob(e)} className="form-stack">
              <div className="field">
                <label htmlFor="pj-type">Service type</label>
                <select id="pj-type" className="select" value={jobType} onChange={(e) => setJobType(e.target.value as typeof jobType)}>
                  <option value="freight">Freight / Reefer Container</option>
                  <option value="warehouse">Warehouse / Cold Storage</option>
                  <option value="packhouse">Packhouse Processing</option>
                  <option value="lab_inspection">Lab Inspection / MRL Testing</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="pj-prov">Provider name</label>
                <input id="pj-prov" className="input" value={providerName} onChange={(e) => setProviderName(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="pj-date">Scheduled date</label>
                <input id="pj-date" className="input" type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="pj-notes">Scope / rate notes</label>
                <textarea id="pj-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary">Save Job Record</button>
            </form>
          </section>
        </div>
      ) : null}

      {tab === 'freight' ? (
        <div className="stack-md">
          <section className="card stack-md" style={{ maxWidth: 560 }}>
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Request Freight / Reefer Coordination</h2>
            <form onSubmit={(e) => void handleCreateJob(e, 'freight')} className="form-stack">
              <div className="field"><label htmlFor="fr-prov">Forwarder / Carrier name</label><input id="fr-prov" className="input" value={providerName} onChange={(e) => setProviderName(e.target.value)} required /></div>
              <div className="field"><label htmlFor="fr-dt">Target dispatch date</label><input id="fr-dt" className="input" type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} /></div>
              <div className="field"><label htmlFor="fr-nt">Route, container &amp; quote notes</label><textarea id="fr-nt" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. 40ft reefer Nhava Sheva → Jebel Ali, 13.5°C" /></div>
              <button type="submit" className="btn btn-primary">Log Freight Request</button>
            </form>
          </section>
          <div className="card stack-sm"><h3 style={{ margin: 0 }}>Freight Jobs ({freightJobs.length})</h3>{renderJobTable(freightJobs, 'No freight jobs recorded')}</div>
        </div>
      ) : null}

      {tab === 'warehouse' ? (
        <div className="stack-md">
          <section className="card stack-md" style={{ maxWidth: 560 }}>
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Book Cold Storage / Packhouse Slot</h2>
            <form onSubmit={(e) => void handleCreateJob(e, 'warehouse')} className="form-stack">
              <div className="field"><label htmlFor="wh-prov">Facility name</label><input id="wh-prov" className="input" value={providerName} onChange={(e) => setProviderName(e.target.value)} required /></div>
              <div className="field"><label htmlFor="wh-dt">Target intake date</label><input id="wh-dt" className="input" type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} /></div>
              <div className="field"><label htmlFor="wh-nt">Capacity &amp; temp notes</label><textarea id="wh-nt" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. 20 MT pre-cooling bay" /></div>
              <button type="submit" className="btn btn-primary">Log Warehouse Record</button>
            </form>
          </section>
          <div className="card stack-sm"><h3 style={{ margin: 0 }}>Warehouse &amp; Packhouse ({warehouseJobs.length})</h3>{renderJobTable(warehouseJobs, 'No warehouse bookings recorded')}</div>
        </div>
      ) : null}

      {tab === 'lab' ? (
        <div className="stack-md">
          <section className="card stack-md" style={{ maxWidth: 560 }}>
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Request Lab Inspection / MRL Test</h2>
            <form onSubmit={(e) => void handleCreateJob(e, 'lab_inspection')} className="form-stack">
              <div className="field"><label htmlFor="lb-prov">Independent Lab / Inspector</label><input id="lb-prov" className="input" value={providerName} onChange={(e) => setProviderName(e.target.value)} required /></div>
              <div className="field"><label htmlFor="lb-dt">Inspection date</label><input id="lb-dt" className="input" type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} /></div>
              <div className="field"><label htmlFor="lb-nt">Testing scope</label><textarea id="lb-nt" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Pesticide MRL screening, carton weight audit" /></div>
              <button type="submit" className="btn btn-primary">Log Lab Request</button>
            </form>
          </section>
          <div className="card stack-sm"><h3 style={{ margin: 0 }}>Lab Jobs ({labJobs.length})</h3>{renderJobTable(labJobs, 'No lab inspection jobs recorded')}</div>
        </div>
      ) : null}

      {tab === 'jobs' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>All Scheduled Partner Jobs ({jobs.length})</h2>
          {renderJobTable(jobs, 'No partner jobs yet')}
        </div>
      ) : null}

      {tab === 'profile' ? (
        <div className="card stack-md" style={{ maxWidth: 620 }}>
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Partner Service Profile (SCR-081)</h2>
          <p className="muted" style={{ margin: 0 }}>
            Organization details are managed under your primary account settings. Service accreditation badges are never self-issued — record independent verification checks under Admin → Verifications.
          </p>
          <div className="kv-grid">
            <div className="kv-item"><div className="kv-label">Account</div><div className="kv-value">{user.full_name}</div></div>
            <div className="kv-item"><div className="kv-label">Primary Org</div><div className="kv-value">{user.organizations?.[0]?.name ?? 'None linked'}</div></div>
            <div className="kv-item"><div className="kv-label">Country</div><div className="kv-value">{user.country_code}</div></div>
            <div className="kv-item"><div className="kv-label">Roles</div><div className="kv-value">{user.roles.join(', ')}</div></div>
          </div>
        </div>
      ) : null}
    </WorkspaceShell>
  );
}
