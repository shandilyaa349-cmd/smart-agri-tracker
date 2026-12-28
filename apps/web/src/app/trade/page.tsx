'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Ban,
  Download,
  FileText,
  Flag,
  History,
  MessageSquare,
  Send,
  ShoppingCart,
  Truck,
  Upload,
} from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, formatDate, formatMoney, formatQuantity, getStoredAccessToken, resolveApiConfig } from '@/lib/api';
import { AuthGate, EmptyState, ErrorState } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import { ReportModal } from '@/components/ReportModal';
import { WorkspaceShell } from '@/components/WorkspaceShell';
import type {
  Conversation,
  DisputeRecord,
  DocumentRecord,
  Message,
  NotificationItem,
  Order,
  ShipmentMilestone,
} from '@/lib/types';

export default function TradeWorkspacePage() {
  const { user, authLoading } = useApp();
  const [tab, setTab] = useState('inbox');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [msgText, setMsgText] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [shipments, setShipments] = useState<ShipmentMilestone[]>([]);
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ type: 'message' | 'user'; id: string; label: string } | null>(null);

  // Shipment form
  const [shipOrderId, setShipOrderId] = useState('');
  const [shipMilestone, setShipMilestone] = useState('Packhouse Dispatch');
  const [shipLocation, setShipLocation] = useState('Jalgaon, IN');
  const [shipNote, setShipNote] = useState('');

  // Dispute form
  const [dispOrderId, setDispOrderId] = useState('');
  const [dispReason, setDispReason] = useState('quality_variance');
  const [dispDesc, setDispDesc] = useState('');

  async function loadAll() {
    if (!user) return;
    setError(null);
    const [cRes, oRes, sRes, dRes, dpRes, nRes] = await Promise.allSettled([
      apiRequest<Conversation[]>('/api/v1/conversations'),
      apiRequest<Order[]>('/api/v1/orders'),
      apiRequest<ShipmentMilestone[]>('/api/v1/shipments'),
      apiRequest<DocumentRecord[]>('/api/v1/documents'),
      apiRequest<DisputeRecord[]>('/api/v1/disputes'),
      apiRequest<NotificationItem[]>('/api/v1/notifications'),
    ]);
    if (cRes.status === 'fulfilled') {
      setConversations(cRes.value);
      if (!activeConv && cRes.value.length > 0) {
        setActiveConv(cRes.value[0]);
      }
    }
    if (oRes.status === 'fulfilled') {
      setOrders(oRes.value);
      if (oRes.value.length > 0) {
        setShipOrderId((prev) => prev || oRes.value[0].id);
        setDispOrderId((prev) => prev || oRes.value[0].id);
      }
    }
    if (sRes.status === 'fulfilled' && Array.isArray(sRes.value)) setShipments(sRes.value);
    if (dRes.status === 'fulfilled') setDocs(dRes.value);
    if (dpRes.status === 'fulfilled' && Array.isArray(dpRes.value)) setDisputes(dpRes.value);
    if (nRes.status === 'fulfilled' && Array.isArray(nRes.value)) setNotifications(nRes.value);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (!activeConv || !user) return;
    void apiRequest<Message[]>(`/api/v1/conversations/${encodeURIComponent(activeConv.id)}/messages`)
      .then(setMessages)
      .catch(() => setMessages([]));
  }, [activeConv?.id, user?.id]);

  if (authLoading) return <div className="container page-shell"><div className="skeleton" style={{ height: 220 }} /></div>;
  if (!user) return <AuthGate roleLabel="Trade & Orders Workspace" />;

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConv || !msgText.trim()) return;
    setError(null);
    try {
      const sent = await apiRequest<Message>(`/api/v1/conversations/${encodeURIComponent(activeConv.id)}/messages`, {
        method: 'POST',
        body: { body: msgText.trim() },
      });
      setMessages((prev) => [...prev, sent]);
      setMsgText('');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Message could not be sent.');
    }
  }

  async function handleBlockOtherUser() {
    if (!activeConv) return;
    const otherId = activeConv.participant_user_ids.find((uid) => uid !== user?.id);
    if (!otherId) return;
    try {
      await apiRequest('/api/v1/blocks', {
        method: 'POST',
        body: { blocked_user_id: otherId, reason: 'Blocked from trade conversation' },
      });
      setNotice('User blocked. Manage blocks under Settings.');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not block user.');
    }
  }

  async function handleAddShipment(e: React.FormEvent) {
    e.preventDefault();
    if (!shipOrderId) return;
    setNotice(null);
    try {
      await apiRequest('/api/v1/shipments', {
        method: 'POST',
        body: {
          order_id: shipOrderId,
          milestone: shipMilestone.trim(),
          location: shipLocation.trim() || undefined,
          carrier_note: shipNote.trim() || undefined,
        },
      });
      setShipNote('');
      setNotice('Manual shipment milestone added (is_verified_live: false).');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not log shipment milestone.');
    }
  }

  async function handleCreateDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!dispOrderId || !dispDesc.trim()) return;
    setNotice(null);
    try {
      await apiRequest('/api/v1/disputes', {
        method: 'POST',
        body: { order_id: dispOrderId, reason: dispReason, description: dispDesc.trim() },
      });
      setDispDesc('');
      setNotice('Dispute claim recorded for moderator review.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not create dispute.');
    }
  }

  async function handleMarkRead(notifId: string) {
    try {
      await apiRequest(`/api/v1/notifications/${encodeURIComponent(notifId)}/read`, { method: 'POST' });
      setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, is_read: true } : n)));
    } catch {
      // ignore
    }
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <WorkspaceShell
      roleTag="Trade"
      title="Trade & Orders Hub"
      subtitle="Participant-isolated messaging, manual order tracking (zero escrow), shipment milestones, documents, disputes, and trade alerts."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: 'inbox', label: 'Inbox & Messages', icon: <MessageSquare size={16} aria-hidden="true" /> },
        { id: 'orders', label: 'Orders', icon: <ShoppingCart size={16} aria-hidden="true" /> },
        { id: 'shipments', label: 'Shipment Milestones', icon: <Truck size={16} aria-hidden="true" /> },
        { id: 'documents', label: 'Documents', icon: <FileText size={16} aria-hidden="true" /> },
        { id: 'disputes', label: 'Disputes', icon: <AlertTriangle size={16} aria-hidden="true" /> },
        { id: 'notifications', label: `Notifications (${unreadCount})`, icon: <Bell size={16} aria-hidden="true" /> },
        { id: 'audit', label: 'Order History', icon: <History size={16} aria-hidden="true" /> },
      ]}
    >
      {error ? <ErrorState message={error} onRetry={() => void loadAll()} /> : null}
      {notice ? <div className="callout callout-ok" role="status">{notice}</div> : null}

      {tab === 'inbox' ? (
        conversations.length === 0 ? (
          <EmptyState title="No conversations yet" description="Start an inquiry from any approved listing page to open a participant-isolated thread." actionLabel="Browse Catalog" actionHref="/catalog" />
        ) : (
          <div className="grid-2" style={{ gridTemplateColumns: 'minmax(220px, 0.42fr) minmax(0, 1fr)', alignItems: 'start' }}>
            <div className="card stack-sm" style={{ padding: 12 }}>
              <strong style={{ padding: '4px 8px', fontSize: '0.88rem' }}>Threads ({conversations.length})</strong>
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`workspace-nav-btn ${activeConv?.id === c.id ? 'active' : ''}`}
                  style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}
                  onClick={() => setActiveConv(c)}
                >
                  <span style={{ fontWeight: 700 }}>{c.subject ?? 'Trade Conversation'}</span>
                  <span style={{ fontSize: '0.76rem', opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
                    {c.last_message_preview ?? 'No messages yet'}
                  </span>
                </button>
              ))}
            </div>

            <div className="card stack-md">
              {activeConv ? (
                <>
                  <div className="row-between">
                    <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{activeConv.subject ?? 'Conversation'}</h2>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleBlockOtherUser()}>
                      <Ban size={14} aria-hidden="true" />
                      Block User
                    </button>
                  </div>
                  <div className="stack-sm" style={{ maxHeight: 340, overflowY: 'auto', padding: 4 }}>
                    {messages.map((m) => {
                      const mine = m.sender_user_id === user.id;
                      return (
                        <div
                          key={m.id}
                          style={{
                            alignSelf: mine ? 'flex-end' : 'flex-start',
                            maxWidth: '82%',
                            background: mine ? 'var(--forest-soft)' : 'var(--bg-subtle)',
                            border: '1px solid var(--border)',
                            borderRadius: 12,
                            padding: '10px 12px',
                          }}
                        >
                          <div style={{ fontSize: '0.92rem' }}>{m.body}</div>
                          <div className="row-between subtle" style={{ fontSize: '0.74rem', marginTop: 4 }}>
                            <span>{formatDate(m.created_at)}</span>
                            {!mine ? (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ minHeight: 28, padding: '2px 6px', fontSize: '0.74rem' }}
                                onClick={() => setReportTarget({ type: 'message', id: m.id, label: 'Conversation message' })}
                              >
                                <Flag size={11} aria-hidden="true" /> Report
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <form onSubmit={handleSendMessage} className="row-wrap" style={{ flexWrap: 'nowrap' }}>
                    <label htmlFor="msg-body" className="skip-link">Message</label>
                    <input
                      id="msg-body"
                      className="input"
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder="Write a message..."
                      required
                    />
                    <button type="submit" className="btn btn-primary">
                      <Send size={15} aria-hidden="true" />
                      Send
                    </button>
                  </form>
                </>
              ) : null}
            </div>
          </div>
        )
      ) : null}

      {tab === 'orders' || tab === 'audit' ? (
        <div className="card stack-md">
          <div className="callout callout-info" style={{ fontSize: '0.86rem' }}>
            Manual status records only. Farmer-to-World does not hold funds, process payments, or offer escrow (<code>is_escrow: false</code>).
          </div>
          {orders.length === 0 ? (
            <EmptyState title="No orders yet" description="Accepting a buyer quote creates a manual order status record here." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Order #</th><th>Crop</th><th>Volume</th><th>Total</th><th>Escrow</th><th>Status</th><th>Updated</th></tr></thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="mono"><strong>{o.order_number}</strong></td>
                      <td>{o.crop_name}</td>
                      <td>{formatQuantity(o.quantity, o.unit)}</td>
                      <td>{formatMoney(o.total_amount, o.currency_code)}</td>
                      <td><span className="badge badge-neutral">No</span></td>
                      <td><StatusBadge status={o.status} /></td>
                      <td>{formatDate(o.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'shipments' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Log Manual Shipment Milestone</h2>
            <p className="subtle" style={{ margin: 0 }}>Recorded as <code>source: manual_record</code>, <code>is_verified_live: false</code> (never fake live GPS).</p>
            <form onSubmit={handleAddShipment} className="form-stack">
              <div className="field">
                <label htmlFor="sh-ord">Order</label>
                <select id="sh-ord" className="select" value={shipOrderId} onChange={(e) => setShipOrderId(e.target.value)} required>
                  <option value="">Select order…</option>
                  {orders.map((o) => <option key={o.id} value={o.id}>{o.order_number} ({o.crop_name})</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="sh-ms">Milestone</label>
                <input id="sh-ms" className="input" value={shipMilestone} onChange={(e) => setShipMilestone(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="sh-loc">Location</label>
                <input id="sh-loc" className="input" value={shipLocation} onChange={(e) => setShipLocation(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="sh-note">Carrier / dispatch note</label>
                <textarea id="sh-note" className="textarea" value={shipNote} onChange={(e) => setShipNote(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={!shipOrderId}>Record Milestone</button>
            </form>
          </section>

          <section className="card stack-sm">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Milestones ({shipments.length})</h2>
            {shipments.length === 0 ? (
              <p className="subtle" style={{ margin: 0 }}>No manual shipment milestones recorded yet.</p>
            ) : (
              shipments.map((s) => (
                <div key={s.id} className="kv-item stack-sm" style={{ gap: 3 }}>
                  <div className="row-between">
                    <strong>{s.milestone}</strong>
                    <span className="badge badge-neutral">Manual record</span>
                  </div>
                  <div className="subtle">{s.location ?? 'Location unspecified'} · {formatDate(s.created_at)}</div>
                  {s.carrier_note ? <div className="subtle">{s.carrier_note}</div> : null}
                </div>
              ))
            )}
          </section>
        </div>
      ) : null}

      {tab === 'documents' ? (
        <DocumentVaultPanel
          docs={docs}
          primaryOrgId={user.organizations?.[0]?.id ?? null}
          orders={orders}
          onUploaded={() => void loadAll()}
          onNotice={setNotice}
          onError={setError}
        />
      ) : null}

      {tab === 'disputes' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Open Claim / Dispute</h2>
            <form onSubmit={handleCreateDispute} className="form-stack">
              <div className="field">
                <label htmlFor="dp-ord">Order</label>
                <select id="dp-ord" className="select" value={dispOrderId} onChange={(e) => setDispOrderId(e.target.value)} required>
                  <option value="">Select order…</option>
                  {orders.map((o) => <option key={o.id} value={o.id}>{o.order_number}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="dp-rsn">Reason</label>
                <select id="dp-rsn" className="select" value={dispReason} onChange={(e) => setDispReason(e.target.value)}>
                  <option value="quality_variance">Quality / Grade variance</option>
                  <option value="quantity_shortage">Weight / Quantity shortage</option>
                  <option value="delay">Dispatch delay</option>
                  <option value="documentation">Documentation mismatch</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="dp-desc">Description</label>
                <textarea id="dp-desc" className="textarea" value={dispDesc} onChange={(e) => setDispDesc(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-danger" disabled={!dispOrderId}>Submit Dispute Record</button>
            </form>
          </section>

          <section className="card stack-sm">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Disputes ({disputes.length})</h2>
            {disputes.length === 0 ? (
              <p className="subtle" style={{ margin: 0 }}>No open disputes.</p>
            ) : (
              disputes.map((d) => (
                <div key={d.id} className="kv-item stack-sm" style={{ gap: 4 }}>
                  <div className="row-between"><strong>{d.reason}</strong><StatusBadge status={d.status} /></div>
                  <div className="subtle">{d.description}</div>
                </div>
              ))
            )}
          </section>
        </div>
      ) : null}

      {tab === 'notifications' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Trade Alerts ({notifications.length})</h2>
          {notifications.length === 0 ? (
            <EmptyState title="All caught up" description="No trade notifications right now." />
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="kv-item row-between" style={{ opacity: n.is_read ? 0.72 : 1 }}>
                <div>
                  <strong>{n.title ?? n.category ?? 'Notification'}</strong>
                  <div className="subtle">{n.message ?? ''}</div>
                </div>
                {!n.is_read ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleMarkRead(n.id)}>
                    Mark read
                  </button>
                ) : (
                  <span className="badge badge-neutral">Read</span>
                )}
              </div>
            ))
          )}
        </div>
      ) : null}

      {reportTarget ? (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          targetLabel={reportTarget.label}
          onClose={() => setReportTarget(null)}
        />
      ) : null}
    </WorkspaceShell>
  );
}

function DocumentVaultPanel({
  docs,
  primaryOrgId,
  orders,
  onUploaded,
  onNotice,
  onError,
}: {
  docs: DocumentRecord[];
  primaryOrgId: string | null;
  orders: Order[];
  onUploaded: () => void;
  onNotice: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  const [entityType, setEntityType] = useState<'organization' | 'order' | 'lot' | 'pooled_lot' | 'rfq'>('organization');
  const [entityId, setEntityId] = useState(primaryOrgId ?? '');
  const [docType, setDocType] = useState('packhouse_note');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (entityType === 'organization' && primaryOrgId && !entityId) {
      setEntityId(primaryOrgId);
    } else if (entityType === 'order' && orders[0]?.id) {
      setEntityId(orders[0].id);
    }
  }, [entityType, primaryOrgId, orders, entityId]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryOrgId) {
      onError('Create an organization in Settings before uploading documents.');
      return;
    }
    if (!file) {
      onError('Select a PDF, JPEG, PNG, or WEBP file (max 10 MB).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onError('File exceeds the 10 MB upload limit.');
      return;
    }
    const cfg = resolveApiConfig();
    if (!cfg.ok || !cfg.baseUrl) {
      onError(cfg.reason ?? 'API base URL is not configured.');
      return;
    }
    setUploading(true);
    onNotice(null);
    onError(null);
    try {
      const formData = new FormData();
      formData.append('organization_id', primaryOrgId);
      formData.append('entity_type', entityType);
      formData.append('entity_id', entityId.trim() || primaryOrgId);
      formData.append('doc_type', docType.trim());
      if (notes.trim()) formData.append('notes', notes.trim());
      formData.append('file', file);

      const token = getStoredAccessToken();
      const res = await fetch(`${cfg.baseUrl}/api/v1/documents/upload`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(typeof errBody.detail === 'string' ? errBody.detail : `Upload failed (HTTP ${res.status}).`);
      }
      const uploaded = (await res.json()) as DocumentRecord;
      setFile(null);
      setNotes('');
      onNotice(`Uploaded "${uploaded.filename}" (SHA-256: ${uploaded.sha256?.slice(0, 12) ?? 'recorded'}…, status: unverified_user_upload).`);
      onUploaded();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(doc: DocumentRecord) {
    const cfg = resolveApiConfig();
    if (!cfg.ok || !cfg.baseUrl) {
      onError(cfg.reason ?? 'API base URL is not configured.');
      return;
    }
    onError(null);
    try {
      const token = getStoredAccessToken();
      const res = await fetch(`${cfg.baseUrl}/api/v1/documents/${encodeURIComponent(doc.id)}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) {
        throw new Error(`Download failed (HTTP ${res.status}).`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.filename || 'document';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not download document.');
    }
  }

  return (
    <div className="stack-lg">
      <section className="card stack-md" style={{ maxWidth: 660 }}>
        <div>
          <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Upload size={18} aria-hidden="true" />
            Upload Trade Document (SCR-062)
          </h2>
          <p className="subtle" style={{ margin: 0 }}>
            Accepted: PDF, JPEG, PNG, WEBP (max 10 MB, magic-byte validated). Stored as <code>unverified_user_upload</code> — never presented as a government certificate.
          </p>
        </div>
        <form onSubmit={handleUpload} className="form-stack">
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="dv-et">Entity type</label>
              <select id="dv-et" className="select" value={entityType} onChange={(e) => setEntityType(e.target.value as typeof entityType)}>
                <option value="organization">Organization</option>
                <option value="order">Order</option>
                <option value="lot">Crop Lot</option>
                <option value="pooled_lot">Pooled Lot</option>
                <option value="rfq">RFQ</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="dv-eid">Entity ID</label>
              <input id="dv-eid" className="input mono" value={entityId} onChange={(e) => setEntityId(e.target.value)} required />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="dv-dt">Document type</label>
              <input id="dv-dt" className="input" value={docType} onChange={(e) => setDocType(e.target.value)} required placeholder="e.g. packhouse_note, invoice, lab_pdf" />
            </div>
            <div className="field">
              <label htmlFor="dv-file">File (PDF/JPEG/PNG/WEBP ≤ 10 MB)</label>
              <input id="dv-file" className="input" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="dv-notes">Notes (optional)</label>
            <input id="dv-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reference number or description" />
          </div>
          <button type="submit" className="btn btn-primary" disabled={uploading}>
            <Upload size={15} aria-hidden="true" />
            {uploading ? 'Uploading…' : 'Upload Document'}
          </button>
        </form>
      </section>

      <div className="card stack-sm">
        <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Document Vault ({docs.length})</h2>
        <p className="subtle" style={{ margin: 0 }}>Authorized participant download only (<code>X-Content-Type-Options: nosniff</code>).</p>
        {docs.length === 0 ? (
          <EmptyState title="No documents uploaded" description="Upload a PDF or image above to store it privately with SHA-256 verification." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Filename</th><th>Type</th><th>SHA-256</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td><strong>{d.filename}</strong><div className="subtle">{Math.ceil((d.size_bytes ?? 0) / 1024)} KB</div></td>
                    <td>{d.doc_type}</td>
                    <td className="mono">{d.sha256 ? `${d.sha256.slice(0, 12)}…` : '—'}</td>
                    <td><StatusBadge status={d.verification_status} /></td>
                    <td>{formatDate(d.created_at)}</td>
                    <td>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleDownload(d)}>
                        <Download size={14} aria-hidden="true" />
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

