'use client';

import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Coins,
  LayoutDashboard,
  Leaf,
  Package,
  Pencil,
  Plus,
  Quote as QuoteIcon,
  Scale,
  Sparkles,
  Tractor,
  Truck,
} from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, formatDate, formatMoney, formatQuantity } from '@/lib/api';
import { AuthGate, EmptyState, ErrorState } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceShell } from '@/components/WorkspaceShell';
import type {
  CollectionRecord,
  CropLot,
  DeterministicAiResponse,
  Farm,
  LotLedgerEntry,
  LotMatchCandidate,
  MatchResponse,
  Order,
  Quote,
  SettlementRecord,
} from '@/lib/types';

export default function FarmerWorkspacePage() {
  const { user, authLoading, primaryOrgId } = useApp();
  const [tab, setTab] = useState('dashboard');
  const [farms, setFarms] = useState<Farm[]>([]);
  const [lots, setLots] = useState<CropLot[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settlements, setSettlements] = useState<SettlementRecord[]>([]);
  const [ledger, setLedger] = useState<LotLedgerEntry[]>([]);
  const [ledgerLotId, setLedgerLotId] = useState<string | null>(null);
  const [matches, setMatches] = useState<LotMatchCandidate[]>([]);
  const [matchLotId, setMatchLotId] = useState<string | null>(null);
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [draftText, setDraftText] = useState('20 MT G9 Cavendish Banana Grade A from Jalgaon Maharashtra, 13kg export cartons, target 28 INR/kg.');
  const [draftResult, setDraftResult] = useState<DeterministicAiResponse | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const [editingLot, setEditingLot] = useState<CropLot | null>(null);
  const [editGrade, setEditGrade] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editNote, setEditNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Farm form
  const [farmName, setFarmName] = useState('');
  const [farmState, setFarmState] = useState('Maharashtra');
  const [farmDistrict, setFarmDistrict] = useState('');
  const [farmArea, setFarmArea] = useState('');
  const [farmCrops, setFarmCrops] = useState('Banana, Mango');

  // Lot form
  const [cropName, setCropName] = useState('');
  const [variety, setVariety] = useState('');
  const [categorySlug, setCategorySlug] = useState('fresh-fruits');
  const [grade, setGrade] = useState('A');
  const [qtyTotal, setQtyTotal] = useState('');
  const [unit, setUnit] = useState('mt');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [harvestDate, setHarvestDate] = useState('');
  const [originRegion, setOriginRegion] = useState('Jalgaon');
  const [packaging, setPackaging] = useState('13kg corrugated export cartons');
  const [farmIdForLot, setFarmIdForLot] = useState('');

  async function loadAll() {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [fRes, lRes, qRes, oRes, cRes] = await Promise.allSettled([
        apiRequest<Farm[]>('/api/v1/farms'),
        apiRequest<CropLot[]>('/api/v1/lots'),
        apiRequest<Quote[]>('/api/v1/quotes'),
        apiRequest<Order[]>('/api/v1/orders'),
        apiRequest<CollectionRecord[]>('/api/v1/collections'),
      ]);
      if (fRes.status === 'fulfilled') setFarms(fRes.value);
      if (lRes.status === 'fulfilled') setLots(lRes.value);
      if (qRes.status === 'fulfilled') setQuotes(qRes.value);
      if (cRes.status === 'fulfilled' && Array.isArray(cRes.value)) setCollections(cRes.value);
      if (oRes.status === 'fulfilled') {
        setOrders(oRes.value);
        if (oRes.value.length > 0) {
          const allSet: SettlementRecord[] = [];
          for (const ord of oRes.value.slice(0, 5)) {
            try {
              const s = await apiRequest<SettlementRecord[]>(`/api/v1/orders/${encodeURIComponent(ord.id)}/settlements`);
              if (Array.isArray(s)) allSet.push(...s);
            } catch {
              // optional stage 2 route
            }
          }
          setSettlements(allSet);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not load farmer workspace.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (authLoading) return <div className="container page-shell"><div className="skeleton" style={{ height: 220 }} /></div>;
  if (!user) return <AuthGate roleLabel="Farmer Workspace" />;

  async function handleCreateFarm(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryOrgId) {
      setError('Create an organization in Settings before adding farms.');
      return;
    }
    setNotice(null);
    setError(null);
    try {
      await apiRequest('/api/v1/farms', {
        method: 'POST',
        body: {
          organization_id: primaryOrgId,
          name: farmName.trim(),
          country_code: user?.country_code || 'IN',
          state_region: farmState.trim() || undefined,
          district: farmDistrict.trim() || undefined,
          area_hectares: farmArea ? Number(farmArea) : undefined,
          primary_crops: farmCrops.trim() || undefined,
        },
      });
      setFarmName('');
      setFarmDistrict('');
      setFarmArea('');
      setNotice('Farm added successfully.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to create farm.');
    }
  }

  async function handleCreateLot(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryOrgId) {
      setError('Create an organization in Settings before adding crop lots.');
      return;
    }
    setNotice(null);
    setError(null);
    try {
      const created = await apiRequest<CropLot>('/api/v1/lots', {
        method: 'POST',
        body: {
          organization_id: primaryOrgId,
          farm_id: farmIdForLot || undefined,
          crop_name: cropName.trim(),
          variety: variety.trim() || undefined,
          category_slug: categorySlug,
          grade: grade.trim(),
          quantity_total: Number(qtyTotal),
          unit,
          price_per_unit: pricePerUnit ? Number(pricePerUnit) : undefined,
          currency_code: currency,
          harvest_date: harvestDate || undefined,
          origin_country: user?.country_code || 'IN',
          origin_region: originRegion.trim() || undefined,
          packaging: packaging.trim() || undefined,
        },
      });
      setCropName('');
      setVariety('');
      setQtyTotal('');
      setPricePerUnit('');
      setNotice(`Crop lot created (${created.crop_name}, ${created.quantity_total} ${created.unit.toUpperCase()}).`);
      await loadAll();
      setTab('inventory');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not create crop lot.');
    }
  }

  async function handlePublishLot(lotId: string) {
    setNotice(null);
    setError(null);
    try {
      await apiRequest(`/api/v1/lots/${encodeURIComponent(lotId)}/publish`, { method: 'POST' });
      setNotice('Lot submitted for moderation review. Once approved it appears in /catalog.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not publish lot.');
    }
  }

  async function handleViewLedger(lotId: string) {
    setLedgerLotId(lotId);
    try {
      const entries = await apiRequest<LotLedgerEntry[]>(`/api/v1/lots/${encodeURIComponent(lotId)}/ledger`);
      setLedger(entries);
    } catch {
      setLedger([]);
    }
  }

  async function handleLoadMatches(lotId: string) {
    setMatchLotId(lotId);
    try {
      const res = await apiRequest<MatchResponse<LotMatchCandidate>>(`/api/v1/matches/for-lot/${encodeURIComponent(lotId)}`);
      setMatches(res.matches ?? []);
    } catch {
      setMatches([]);
    }
  }

  async function handleSaveEditLot(e: React.FormEvent) {
    e.preventDefault();
    if (!editingLot) return;
    setNotice(null);
    setError(null);
    try {
      await apiRequest(`/api/v1/lots/${encodeURIComponent(editingLot.id)}`, {
        method: 'PATCH',
        body: {
          grade: editGrade.trim() || undefined,
          price_per_unit: editPrice ? Number(editPrice) : undefined,
          description: editNote.trim() || undefined,
        },
      });
      setNotice(`Updated lot ${editingLot.crop_name}.`);
      setEditingLot(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not update crop lot.');
    }
  }

  async function handleRunAssistedDraft(e: React.FormEvent) {
    e.preventDefault();
    setDraftBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<DeterministicAiResponse>('/api/v1/ai/crop-draft', {
        method: 'POST',
        auth: false,
        body: { text: draftText.trim(), default_country: user?.country_code || 'IN' },
      });
      setDraftResult(res);
      const parsed = (res.draft ?? res.parsed ?? res) as Record<string, unknown>;
      if (typeof parsed.crop_name === 'string') setCropName(parsed.crop_name);
      if (typeof parsed.variety === 'string') setVariety(parsed.variety);
      if (typeof parsed.grade === 'string') setGrade(parsed.grade);
      if (parsed.quantity_total || parsed.quantity) setQtyTotal(String(parsed.quantity_total ?? parsed.quantity));
      if (typeof parsed.unit === 'string' && ['mt', 'kg', 'crate', 'box'].includes(parsed.unit)) setUnit(parsed.unit);
      if (typeof parsed.origin_region === 'string') setOriginRegion(parsed.origin_region);
      setNotice('Draft parsed locally (no paid AI API, never auto-published). Review fields under Add Crop Lot before saving.');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Assisted draft failed.');
    } finally {
      setDraftBusy(false);
    }
  }

  const totalAvailMt = lots
    .filter((l) => l.unit.toLowerCase() === 'mt')
    .reduce((acc, l) => acc + Number(l.quantity_available || 0), 0);

  return (
    <WorkspaceShell
      roleTag="Farmer"
      title="Farmer Portal"
      subtitle="Manage farms, decimal crop lots, assisted text drafts, immutable inventory ledgers, collection schedules, matching buyer RFQs, quotes, and settlement records."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={16} aria-hidden="true" /> },
        { id: 'farms', label: 'Farms', icon: <Tractor size={16} aria-hidden="true" /> },
        { id: 'assisted-draft', label: 'Assisted Draft', icon: <Sparkles size={16} aria-hidden="true" /> },
        { id: 'create-lot', label: 'Add Crop Lot', icon: <Plus size={16} aria-hidden="true" /> },
        { id: 'inventory', label: 'Live Inventory', icon: <Package size={16} aria-hidden="true" /> },
        { id: 'calendar', label: 'Harvest Calendar', icon: <Calendar size={16} aria-hidden="true" /> },
        { id: 'collections', label: 'Collection Schedule', icon: <Truck size={16} aria-hidden="true" /> },
        { id: 'matches', label: 'Matching RFQs', icon: <Scale size={16} aria-hidden="true" /> },
        { id: 'quotes', label: 'Offers & Quotes', icon: <QuoteIcon size={16} aria-hidden="true" /> },
        { id: 'settlements', label: 'Settlements', icon: <Coins size={16} aria-hidden="true" /> },
      ]}
    >
      {error ? <ErrorState message={error} onRetry={() => void loadAll()} /> : null}
      {notice ? <div className="callout callout-ok" role="status">{notice}</div> : null}

      {tab === 'dashboard' ? (
        <div className="stack-lg">
          <div className="grid-4">
            <div className="card">
              <div className="metric-label">Registered Farms</div>
              <div className="metric-value">{farms.length}</div>
            </div>
            <div className="card">
              <div className="metric-label">Active Crop Lots</div>
              <div className="metric-value">{lots.length}</div>
            </div>
            <div className="card">
              <div className="metric-label">Available (MT)</div>
              <div className="metric-value">{totalAvailMt.toFixed(1)}</div>
            </div>
            <div className="card">
              <div className="metric-label">Quotes Sent / Open</div>
              <div className="metric-value">{quotes.length}</div>
            </div>
          </div>

          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={() => setTab('create-lot')}>
              <Plus size={16} aria-hidden="true" />
              Add Crop Lot
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setTab('farms')}>
              Register Farm
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setTab('matches')}>
              Check Matching RFQs
            </button>
          </div>

          <div className="card stack-sm">
            <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Recent Crop Lots</h2>
            {loading ? <div className="skeleton" style={{ height: 80 }} /> : lots.length === 0 ? (
              <EmptyState title="No crop lots yet" description="Create your first harvest lot to list supply or contribute to an FPO pool." actionLabel="Add Crop Lot" onAction={() => setTab('create-lot')} />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Crop</th><th>Grade</th><th>Available / Total</th><th>Harvest</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {lots.slice(0, 6).map((l) => (
                      <tr key={l.id}>
                        <td><strong>{l.crop_name}</strong>{l.variety ? ` (${l.variety})` : ''}</td>
                        <td>{l.grade}</td>
                        <td>{formatQuantity(l.quantity_available, l.unit)} / {formatQuantity(l.quantity_total, l.unit)}</td>
                        <td>{formatDate(l.harvest_date)}</td>
                        <td><StatusBadge status={l.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tab === 'farms' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Register New Farm</h2>
            <form onSubmit={handleCreateFarm} className="form-stack">
              <div className="field">
                <label htmlFor="fm-name">Farm name</label>
                <input id="fm-name" className="input" value={farmName} onChange={(e) => setFarmName(e.target.value)} required minLength={2} placeholder="e.g. Deshmukh Banana Orchard" />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="fm-state">State / Region</label>
                  <input id="fm-state" className="input" value={farmState} onChange={(e) => setFarmState(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="fm-district">District</label>
                  <input id="fm-district" className="input" value={farmDistrict} onChange={(e) => setFarmDistrict(e.target.value)} placeholder="e.g. Jalgaon" />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="fm-area">Area (hectares)</label>
                  <input id="fm-area" className="input" type="number" step="0.1" min="0.1" value={farmArea} onChange={(e) => setFarmArea(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="fm-crops">Primary crops</label>
                  <input id="fm-crops" className="input" value={farmCrops} onChange={(e) => setFarmCrops(e.target.value)} />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Add Farm</button>
            </form>
          </section>

          <section className="card stack-md">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Your Farms ({farms.length})</h2>
            {farms.length === 0 ? (
              <p className="subtle" style={{ margin: 0 }}>No farms registered yet.</p>
            ) : (
              <div className="stack-sm">
                {farms.map((f) => (
                  <div key={f.id} className="kv-item">
                    <strong>{f.name}</strong>
                    <div className="subtle">
                      {[f.district, f.state_region, f.country_code].filter(Boolean).join(', ')}
                      {f.area_hectares ? ` · ${f.area_hectares} ha` : ''}
                    </div>
                    {f.primary_crops ? <div className="subtle">Crops: {f.primary_crops}</div> : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'create-lot' ? (
        <section className="card stack-md" style={{ maxWidth: 680 }}>
          <h2 style={{ fontSize: '1.25rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Leaf size={18} aria-hidden="true" style={{ color: 'var(--forest)' }} />
            Add Crop Lot
          </h2>
          <form onSubmit={handleCreateLot} className="form-stack">
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="lt-crop">Crop name</label>
                <input id="lt-crop" className="input" value={cropName} onChange={(e) => setCropName(e.target.value)} required placeholder="e.g. Banana" />
              </div>
              <div className="field">
                <label htmlFor="lt-var">Variety</label>
                <input id="lt-var" className="input" value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="e.g. G9 Cavendish" />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="lt-cat">Category</label>
                <select id="lt-cat" className="select" value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)}>
                  <option value="fresh-fruits">Fresh Fruits</option>
                  <option value="vegetables">Vegetables</option>
                  <option value="grains-rice">Grains &amp; Rice</option>
                  <option value="spices">Spices</option>
                  <option value="pulses">Pulses</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="lt-grade">Grade</label>
                <input id="lt-grade" className="input" value={grade} onChange={(e) => setGrade(e.target.value)} required />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="lt-qty">Quantity total</label>
                <input id="lt-qty" className="input" type="number" step="0.001" min="0.001" value={qtyTotal} onChange={(e) => setQtyTotal(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="lt-unit">Unit</label>
                <select id="lt-unit" className="select" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  <option value="mt">MT (metric tonnes)</option>
                  <option value="kg">kg</option>
                  <option value="crate">crate</option>
                  <option value="box">box</option>
                </select>
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="lt-price">Indicative price per unit</label>
                <input id="lt-price" className="input" type="number" step="0.01" min="0" value={pricePerUnit} onChange={(e) => setPricePerUnit(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="lt-curr">Currency</label>
                <select id="lt-curr" className="select" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="AED">AED</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="lt-farm">Linked farm (optional)</label>
                <select id="lt-farm" className="select" value={farmIdForLot} onChange={(e) => setFarmIdForLot(e.target.value)}>
                  <option value="">None specified</option>
                  {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="lt-harvest">Harvest date</label>
                <input id="lt-harvest" className="input" type="date" value={harvestDate} onChange={(e) => setHarvestDate(e.target.value)} />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="lt-reg">Origin region</label>
                <input id="lt-reg" className="input" value={originRegion} onChange={(e) => setOriginRegion(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="lt-pack">Packaging</label>
                <input id="lt-pack" className="input" value={packaging} onChange={(e) => setPackaging(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">Save Crop Lot</button>
          </form>
        </section>
      ) : null}

      {tab === 'inventory' ? (
        <div className="stack-md">
          {lots.length === 0 ? (
            <EmptyState title="No crop lots in inventory" description="Add a harvest lot to track quantity, reservations, and ledger events." actionLabel="Add Crop Lot" onAction={() => setTab('create-lot')} />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Crop</th><th>Available</th><th>Reserved</th><th>Price</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {lots.map((l) => (
                    <tr key={l.id}>
                      <td><strong>{l.crop_name}</strong> {l.variety ? `· ${l.variety}` : ''}<div className="subtle">Grade {l.grade}</div></td>
                      <td>{formatQuantity(l.quantity_available, l.unit)}</td>
                      <td>{formatQuantity(l.quantity_reserved, l.unit)}</td>
                      <td>{formatMoney(l.price_per_unit, l.currency_code)}</td>
                      <td><StatusBadge status={l.status} /></td>
                      <td>
                        <div className="row-wrap" style={{ gap: 6 }}>
                          {l.status === 'draft' ? (
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handlePublishLot(l.id)}>Publish</button>
                          ) : null}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setEditingLot(l);
                              setEditGrade(l.grade);
                              setEditPrice(l.price_per_unit ?? '');
                              setEditNote(l.description ?? '');
                            }}
                          >
                            <Pencil size={13} aria-hidden="true" /> Edit
                          </button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleViewLedger(l.id)}>Ledger</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {editingLot ? (
            <form onSubmit={handleSaveEditLot} className="card form-stack" style={{ maxWidth: 520 }}>
              <div className="row-between">
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Edit Lot: {editingLot.crop_name}</h3>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingLot(null)}>Cancel</button>
              </div>
              <div className="form-grid-2">
                <div className="field"><label htmlFor="el-grade">Grade</label><input id="el-grade" className="input" value={editGrade} onChange={(e) => setEditGrade(e.target.value)} /></div>
                <div className="field"><label htmlFor="el-price">Price / {editingLot.unit.toUpperCase()}</label><input id="el-price" className="input" type="number" step="0.01" min="0" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} /></div>
              </div>
              <div className="field"><label htmlFor="el-note">Notes / Description</label><textarea id="el-note" className="textarea" value={editNote} onChange={(e) => setEditNote(e.target.value)} /></div>
              <button type="submit" className="btn btn-primary btn-sm">Save Changes</button>
            </form>
          ) : null}

          {ledgerLotId ? (
            <div className="card stack-sm">
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Immutable Quantity Ledger ({ledgerLotId.slice(0, 8)}…)</h3>
              {ledger.length === 0 ? (
                <p className="subtle" style={{ margin: 0 }}>No ledger entries recorded.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Type</th><th>Delta</th><th>Balance</th><th>Note</th><th>Date</th></tr></thead>
                    <tbody>
                      {ledger.map((e) => (
                        <tr key={e.id}>
                          <td>{e.entry_type}</td>
                          <td className="mono">{e.quantity_delta}</td>
                          <td className="mono">{e.balance_after ?? '—'}</td>
                          <td>{e.note ?? '—'}</td>
                          <td>{formatDate(e.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'calendar' ? (
        <div className="card stack-md">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Harvest Calendar</h2>
          {lots.length === 0 ? (
            <p className="subtle" style={{ margin: 0 }}>Add harvest dates on crop lots to populate your calendar.</p>
          ) : (
            <div className="grid-3">
              {[...lots].sort((a, b) => (a.harvest_date ?? '9999').localeCompare(b.harvest_date ?? '9999')).map((l) => (
                <div key={l.id} className="kv-item stack-sm" style={{ gap: 4 }}>
                  <span className="badge badge-info" style={{ alignSelf: 'flex-start' }}>{formatDate(l.harvest_date)}</span>
                  <strong>{l.crop_name} {l.variety ?? ''}</strong>
                  <div className="subtle">{formatQuantity(l.quantity_available, l.unit)} · Grade {l.grade}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'matches' ? (
        <div className="stack-md">
          <div className="card stack-sm">
            <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Select a lot to find matching buyer RFQs (Deterministic)</h2>
            <div className="row-wrap">
              {lots.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className={`tab-btn ${matchLotId === l.id ? 'active' : ''}`}
                  onClick={() => void handleLoadMatches(l.id)}
                >
                  {l.crop_name} ({formatQuantity(l.quantity_available, l.unit)})
                </button>
              ))}
            </div>
          </div>
          {matchLotId ? (
            matches.length === 0 ? (
              <EmptyState title="No matching RFQs right now" description="Matches appear when approved buyer RFQs share crop category, unit, or grade." />
            ) : (
              <div className="grid-2">
                {matches.map((m) => (
                  <div key={m.rfq_id} className="card stack-sm">
                    <div className="row-between">
                      <strong>{m.title}</strong>
                      <span className="badge badge-ok">Score {m.score}</span>
                    </div>
                    <div className="subtle">{m.buyer_name} · {formatQuantity(m.quantity_required, m.unit)} · Dest {m.destination_country}</div>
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
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Quotes ({quotes.length})</h2>
          {quotes.length === 0 ? (
            <EmptyState title="No quotes yet" description="Open an approved RFQ in /demands to submit a versioned quote." actionLabel="Browse RFQs" actionHref="/demands" />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Quote ID</th><th>Version</th><th>Qty</th><th>Unit Price</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>
                  {quotes.map((q) => (
                    <tr key={q.id}>
                      <td className="mono">{q.id.slice(0, 8)}…</td>
                      <td>v{q.current_version}</td>
                      <td>{formatQuantity(q.quantity, q.unit)}</td>
                      <td>{formatMoney(q.unit_price, q.currency_code)}</td>
                      <td>{formatMoney(q.total_amount, q.currency_code)}</td>
                      <td><StatusBadge status={q.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'settlements' ? (
        <div className="card stack-md">
          <div>
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Manual Settlement Records</h2>
            <p className="subtle" style={{ margin: 0 }}>Reconciliation tracking only (<code>is_escrow: false</code>). Payments happen off-platform.</p>
          </div>
          {settlements.length === 0 ? (
            <EmptyState title="No settlement records recorded" description={`Across ${orders.length} order(s), no farmer settlement reconciliation entries exist yet.`} />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Accepted Qty</th><th>Rate</th><th>Deductions</th><th>Net Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {settlements.map((s) => (
                    <tr key={s.id}>
                      <td>{formatQuantity(s.accepted_quantity, s.unit)}</td>
                      <td>{formatMoney(s.agreed_rate, s.currency_code)}</td>
                      <td>{formatMoney(s.disclosed_deductions ?? '0', s.currency_code)}</td>
                      <td><strong>{formatMoney(s.net_amount, s.currency_code)}</strong></td>
                      <td><StatusBadge status={s.payment_status ?? 'recorded'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
      {tab === 'assisted-draft' ? (
        <section className="card stack-md" style={{ maxWidth: 680 }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} aria-hidden="true" style={{ color: 'var(--forest)' }} />
              Assisted Crop Draft (Deterministic · Never Auto-Publishes)
            </h2>
            <p className="subtle" style={{ margin: 0 }}>
              Describe your harvest in plain text. Our local rule-based parser drafts fields for <strong>explicit farmer review</strong> — no paid AI API required.
            </p>
          </div>
          <form onSubmit={handleRunAssistedDraft} className="form-stack">
            <div className="field">
              <label htmlFor="ad-text">Harvest description</label>
              <textarea id="ad-text" className="textarea" value={draftText} onChange={(e) => setDraftText(e.target.value)} required />
            </div>
            <div className="btn-row">
              <button type="submit" className="btn btn-primary" disabled={draftBusy}>
                {draftBusy ? 'Parsing…' : 'Parse Draft'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setTab('create-lot')}>
                Review &amp; Edit in Add Crop Lot →
              </button>
            </div>
          </form>
          {draftResult ? (
            <div className="stack-sm">
              <div className="row-wrap">
                <span className="badge badge-ok">{draftResult.provider}</span>
                <span className="badge badge-warn">Human Review Required</span>
                <span className="badge badge-info">auto_action_taken: false</span>
              </div>
              <pre style={{ margin: 0, padding: 12, borderRadius: 10, background: 'var(--bg-subtle)', fontSize: '0.82rem' }}>
                {JSON.stringify(draftResult, null, 2)}
              </pre>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'collections' ? (
        <div className="card stack-sm">
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Collection Schedule &amp; Center Weights (SCR-043)</h2>
          <p className="subtle" style={{ margin: 0 }}>Intake weights logged by FPO collection centers linked to your organization.</p>
          {collections.length === 0 ? (
            <EmptyState title="No collections scheduled" description="Collection center intake records logged by your FPO appear here." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Center</th><th>Weight</th><th>Crates</th><th>Collected</th><th>Notes</th></tr></thead>
                <tbody>
                  {collections.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.center_name}</strong></td>
                      <td>{formatQuantity(c.measured_weight, c.unit)}</td>
                      <td>{c.crate_count ?? '—'}</td>
                      <td>{formatDate(c.collected_at ?? c.created_at)}</td>
                      <td>{c.notes ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </WorkspaceShell>
  );
}
