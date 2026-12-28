'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight, ExternalLink, Globe2, ShieldCheck, Sparkles } from 'lucide-react';
import { apiRequest, countryLabel, formatMoney, formatQuantity } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';
import type { DeterministicAiResponse, Listing, OfficialSource, PaginatedResponse, RFQ } from '@/lib/types';

export default function LanePage() {
  const { code } = useParams<{ code: string }>();
  const parts = (code || 'in-ae').toUpperCase().split('-');
  const origin = parts[0] || 'IN';
  const destination = parts[1] || 'AE';

  const [listings, setListings] = useState<Listing[]>([]);
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [sources, setSources] = useState<OfficialSource[]>([]);
  const [checklist, setChecklist] = useState<DeterministicAiResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [lRes, rRes, sRes] = await Promise.allSettled([
        apiRequest<PaginatedResponse<Listing>>('/api/v1/listings', { auth: false, query: { origin_country: origin, limit: 6 } }),
        apiRequest<PaginatedResponse<RFQ>>('/api/v1/rfqs', { auth: false, query: { destination_country: destination, limit: 6 } }),
        apiRequest<OfficialSource[]>('/api/v1/sources', { auth: false }),
      ]);
      if (lRes.status === 'fulfilled') setListings(lRes.value.items ?? []);
      if (rRes.status === 'fulfilled') setRfqs(rRes.value.items ?? []);
      if (sRes.status === 'fulfilled' && Array.isArray(sRes.value)) setSources(sRes.value);
      try {
        const chk = await apiRequest<DeterministicAiResponse>('/api/v1/ai/compliance-checklist', {
          method: 'POST',
          auth: false,
          body: { crop_name: 'G9 Cavendish Banana', origin_country: origin, destination_country: destination },
        });
        setChecklist(chk);
      } catch {
        setChecklist(null);
      }
      setLoading(false);
    }
    void load();
  }, [origin, destination]);

  return (
    <div className="container page-shell stack-lg">
      <div className="split-editorial">
        <div className="stack-md">
          <p className="eyebrow">Trade Corridor</p>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Globe2 size={30} aria-hidden="true" style={{ color: 'var(--forest)' }} />
            {countryLabel(origin)} → {countryLabel(destination)}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Corridor overview connecting origin supply lots, open destination buyer RFQs, official reference agencies, and deterministic compliance checklists. Always confirm final regulatory rules with licensed customs brokers and plant quarantine officers.
          </p>
          <div className="btn-row">
            <Link href="/catalog" className="btn btn-primary">Explore Supply</Link>
            <Link href="/intelligence" className="btn btn-secondary">
              <Sparkles size={15} aria-hidden="true" />
              Estimate Landed Cost
            </Link>
          </div>
          <div className="row-wrap">
            <Link href="/lanes/in-ae" className={`tab-btn ${code === 'in-ae' ? 'active' : ''}`}>IN → AE</Link>
            <Link href="/lanes/in-sa" className={`tab-btn ${code === 'in-sa' ? 'active' : ''}`}>IN → SA</Link>
            <Link href="/lanes/in-nl" className={`tab-btn ${code === 'in-nl' ? 'active' : ''}`}>IN → NL</Link>
            <Link href="/lanes/in-gb" className={`tab-btn ${code === 'in-gb' ? 'active' : ''}`}>IN → GB</Link>
          </div>
        </div>
        <div className="editorial-photo">
          <img src="/images/packhouse-crates.jpg" alt="Export-grade Cavendish banana cartons inside a clean packhouse" />
        </div>
      </div>

      <div className="grid-2">
        <section className="card stack-md">
          <div className="row-between">
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Origin Listings ({origin})</h2>
            <Link href="/catalog" className="subtle">All listings →</Link>
          </div>
          {loading ? (
            <div className="skeleton" style={{ height: 64 }} />
          ) : listings.length === 0 ? (
            <p className="subtle" style={{ margin: 0 }}>No approved listings registered for {origin} yet.</p>
          ) : (
            <div className="stack-sm">
              {listings.map((item) => (
                <Link key={item.id} href={`/listings/${item.id}`} className="kv-item" style={{ color: 'var(--ink)' }}>
                  <div className="row-between">
                    <strong>{item.title}</strong>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="subtle">
                    {formatQuantity(item.available_quantity, item.unit)} · {formatMoney(item.price_per_unit, item.currency_code)}/{item.unit.toUpperCase()}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="card stack-md">
          <div className="row-between">
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Destination RFQs ({destination})</h2>
            <Link href="/demands" className="subtle">All RFQs →</Link>
          </div>
          {loading ? (
            <div className="skeleton" style={{ height: 64 }} />
          ) : rfqs.length === 0 ? (
            <p className="subtle" style={{ margin: 0 }}>No open buyer RFQs for {destination} yet.</p>
          ) : (
            <div className="stack-sm">
              {rfqs.map((rfq) => (
                <Link key={rfq.id} href={`/demands/${rfq.id}`} className="kv-item" style={{ color: 'var(--ink)' }}>
                  <div className="row-between">
                    <strong>{rfq.title}</strong>
                    <StatusBadge status={rfq.status} />
                  </div>
                  <div className="subtle">
                    {formatQuantity(rfq.quantity_required, rfq.unit)} · Target {formatMoney(rfq.target_price_per_unit, rfq.currency_code)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Deterministic Compliance Checklist Preview */}
      {checklist ? (
        <section className="card stack-md">
          <div className="row-between">
            <div>
              <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Indicative Compliance Checklist (G9 Cavendish Banana)</h2>
              <p className="subtle" style={{ margin: 0 }}>
                Provider: <code>{checklist.provider}</code> · Paid AI API required: <strong>No</strong> · Human review required: <strong>Yes</strong>
              </p>
            </div>
            <Link href="/intelligence" className="btn btn-secondary btn-sm">
              Customize in Intelligence
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <pre style={{ margin: 0, padding: 14, borderRadius: 10, background: 'var(--bg-subtle)', overflowX: 'auto', fontSize: '0.82rem' }}>
            {JSON.stringify(checklist, null, 2)}
          </pre>
        </section>
      ) : null}

      {/* Official Source Registry */}
      <section className="card stack-md">
        <div className="row-wrap">
          <ShieldCheck size={20} aria-hidden="true" style={{ color: 'var(--forest)' }} />
          <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Official Reference Source Registry</h2>
        </div>
        <p className="subtle" style={{ margin: 0 }}>
          Reference links only — Farmer-to-World is an independent software platform and holds no endorsement or affiliation with these agencies.
        </p>
        {sources.length === 0 ? (
          <p className="subtle" style={{ margin: 0 }}>Official source registry loads once the seeded backend API is connected.</p>
        ) : (
          <div className="grid-3">
            {sources.map((src) => (
              <div key={src.id} className="kv-item stack-sm" style={{ gap: 4 }}>
                <div className="row-between">
                  <span className="badge badge-info">{src.code}</span>
                  <span className="subtle">{src.country_scope}</span>
                </div>
                <strong>{src.name}</strong>
                <p className="subtle" style={{ margin: 0 }}>{src.description}</p>
                <a href={src.url} target="_blank" rel="noopener noreferrer" className="row-wrap" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                  Visit reference
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
