'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Globe2,
  Leaf,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, countryLabel, formatMoney, formatQuantity } from '@/lib/api';
import { EmptyState, ErrorState, LoadingCards } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import type { Listing, PaginatedResponse, RFQ } from '@/lib/types';

export default function HomePage() {
  const router = useRouter();
  const { t, apiConfigured } = useApp();
  const [query, setQuery] = useState('');
  const [listings, setListings] = useState<Listing[]>([]);
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadLiveFeed() {
    if (!apiConfigured) {
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [lRes, rRes] = await Promise.all([
        apiRequest<PaginatedResponse<Listing>>('/api/v1/listings', { auth: false, query: { limit: 6 } }),
        apiRequest<PaginatedResponse<RFQ>>('/api/v1/rfqs', { auth: false, query: { limit: 4 } }),
      ]);
      setListings(lRes.items ?? []);
      setRfqs(rRes.items ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not load live marketplace feed.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLiveFeed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiConfigured]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/catalog?q=${encodeURIComponent(trimmed)}` : '/catalog');
  }

  return (
    <>
      {/* Editorial Hero */}
      <section className="hero" aria-label="Marketplace overview">
        <img
          src="/images/hero-plantation.jpg"
          alt="Lush green Cavendish banana plantation rows at sunrise in Maharashtra"
          className="hero-bg"
        />
        <div className="hero-overlay" />
        <div className="container hero-content">
          <p className="eyebrow" style={{ color: '#f0cb78' }}>
            {t.heroEyebrow}
          </p>
          <h1>{t.heroTitle}</h1>
          <p className="hero-sub">{t.heroSubtitle}</p>

          <form onSubmit={handleSearch} className="hero-search" role="search" aria-label="Search crop catalog">
            <label htmlFor="home-search-input" className="skip-link">{t.heroSearchBtn}</label>
            <input
              id="home-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.heroSearchPlaceholder}
            />
            <button type="submit" className="btn btn-primary">
              <Search size={16} aria-hidden="true" />
              {t.heroSearchBtn}
            </button>
          </form>

          <div className="btn-row">
            <Link href="/demands" className="btn btn-gold">
              {t.heroBuyCta}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/auth/register?role=farmer" className="btn btn-secondary">
              {t.heroSellCta}
            </Link>
            <Link href="/fpo" className="btn btn-hero-outline">
              {t.heroPoolCta}
            </Link>
          </div>

          <div className="hero-meta-strip">
            <span className="hero-meta-item">
              <CheckCircle2 size={15} aria-hidden="true" />
              {t.heroChipFree}
            </span>
            <span className="hero-meta-item">
              <ShieldCheck size={15} aria-hidden="true" />
              {t.heroChipConsent}
            </span>
            <span className="hero-meta-item">
              <Scale size={15} aria-hidden="true" />
              {t.heroChipEscrow}
            </span>
          </div>
        </div>
      </section>

      {/* Honest Facilitator Banner */}
      <section className="section" style={{ paddingBlock: 32 }}>
        <div className="container">
          <div className="callout callout-info">
            <ShieldCheck size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <p className="callout-title">{t.facilitatorNoticeTitle}</p>
              <p style={{ margin: 0 }}>{t.facilitatorNoticeBody}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Live Approved Listings */}
      <section className="section" style={{ paddingTop: 12 }} aria-labelledby="live-listings-heading">
        <div className="container stack-lg">
          <div className="row-between">
            <div>
              <p className="eyebrow">{t.liveSupplyEyebrow}</p>
              <h2 id="live-listings-heading" className="section-title">{t.liveSupplyTitle}</h2>
              <p className="section-lead">{t.liveSupplyLead}</p>
            </div>
            <div className="row-wrap">
              <Link href="/categories" className="btn btn-ghost btn-sm">{t.navCategories}</Link>
              <Link href="/catalog" className="btn btn-secondary">
                {t.browseAllCatalog}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {loading ? (
            <LoadingCards count={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadLiveFeed} />
          ) : listings.length === 0 ? (
            <EmptyState
              title="No approved listings available yet"
              description="Publish a crop lot from the Farmer or FPO workspace and approve it via moderation to see it live here."
              actionLabel="Go to Farmer Workspace"
              actionHref="/farmer"
            />
          ) : (
            <div className="grid-3">
              {listings.map((item) => (
                <article key={item.id} className="card card-interactive stack-sm">
                  <div className="row-between">
                    <span className="badge badge-info">{item.category_slug}</span>
                    <div className="row-wrap" style={{ gap: 6 }}>
                      {item.is_synthetic ? <span className="badge badge-warn">Synthetic</span> : null}
                      <StatusBadge status={item.moderation_status} />
                    </div>
                  </div>
                  <h3 className="card-title" style={{ marginTop: 4 }}>
                    <Link href={`/listings/${item.id}`} style={{ color: 'var(--ink)' }}>
                      {item.title}
                    </Link>
                  </h3>
                  <p className="subtle" style={{ margin: 0 }}>
                    {item.crop_name}{item.variety ? ` · ${item.variety}` : ''} · Grade {item.grade}
                  </p>
                  <div className="kv-grid" style={{ marginTop: 6 }}>
                    <div className="kv-item">
                      <div className="kv-label">Available</div>
                      <div className="kv-value">{formatQuantity(item.available_quantity, item.unit)}</div>
                    </div>
                    <div className="kv-item">
                      <div className="kv-label">Indicative Price</div>
                      <div className="kv-value">{formatMoney(item.price_per_unit, item.currency_code)}/{item.unit.toUpperCase()}</div>
                    </div>
                  </div>
                  <div className="row-between" style={{ marginTop: 'auto', paddingTop: 8, gap: 10 }}>
                    <span className="subtle" style={{ minWidth: 0, flex: '1 1 auto' }}>{item.origin_region ? `${item.origin_region}, ` : ''}{countryLabel(item.origin_country)}</span>
                    <Link href={`/listings/${item.id}`} className="btn btn-ghost btn-sm" style={{ flexShrink: 0 }}>
                      {t.viewLotBtn}
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Live Buyer Demands (RFQs) */}
      <section className="section section-subtle" aria-labelledby="live-rfqs-heading">
        <div className="container stack-lg">
          <div className="row-between">
            <div>
              <p className="eyebrow">{t.activeRfqsEyebrow}</p>
              <h2 id="live-rfqs-heading" className="section-title">{t.activeRfqsTitle}</h2>
              <p className="section-lead">{t.activeRfqsLead}</p>
            </div>
            <Link href="/demands" className="btn btn-secondary">
              {t.viewAllRfqs}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <LoadingCards count={2} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadLiveFeed} />
          ) : rfqs.length === 0 ? (
            <EmptyState
              title="No open buyer RFQs yet"
              description="Buyers and importers can post structured RFQs from the Buyer Portal."
              actionLabel="Post an RFQ"
              actionHref="/buyer"
            />
          ) : (
            <div className="grid-2">
              {rfqs.map((rfq) => (
                <article key={rfq.id} className="card card-interactive stack-sm">
                  <div className="row-between">
                    <span className="badge badge-neutral">RFQ · {countryLabel(rfq.destination_country)}</span>
                    <div className="row-wrap" style={{ gap: 6 }}>
                      {rfq.is_synthetic ? <span className="badge badge-warn">Synthetic</span> : null}
                      <StatusBadge status={rfq.status} />
                    </div>
                  </div>
                  <h3 className="card-title">
                    <Link href={`/demands/${rfq.id}`} style={{ color: 'var(--ink)' }}>
                      {rfq.title}
                    </Link>
                  </h3>
                  <p className="subtle" style={{ margin: 0 }}>
                    {rfq.crop_name} · Grade {rfq.grade_required} · Buyer: {rfq.buyer_name ?? 'Verified org'}
                  </p>
                  <div className="kv-grid">
                    <div className="kv-item">
                      <div className="kv-label">Volume Needed</div>
                      <div className="kv-value">{formatQuantity(rfq.quantity_required, rfq.unit)}</div>
                    </div>
                    <div className="kv-item">
                      <div className="kv-label">Target Price</div>
                      <div className="kv-value">{formatMoney(rfq.target_price_per_unit, rfq.currency_code)}/{rfq.unit.toUpperCase()}</div>
                    </div>
                  </div>
                  <div className="row-between" style={{ paddingTop: 6 }}>
                    <span className="subtle">Origin pref: {rfq.origin_country_preference ?? 'Open'}</span>
                    <Link href={`/demands/${rfq.id}`} className="btn btn-ghost btn-sm">
                      {t.inspectMatchBtn}
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Editorial Corridor Spotlight */}
      <section className="section" aria-labelledby="lane-heading">
        <div className="container split-editorial">
          <div className="stack-md">
            <p className="eyebrow">{t.laneEyebrow}</p>
            <h2 id="lane-heading" className="section-title">{t.laneTitle}</h2>
            <p className="muted" style={{ margin: 0 }}>{t.laneBody}</p>
            <ul className="muted" style={{ margin: 0, paddingInlineStart: 20 }}>
              <li>Transactional anti-oversell ledger guards every lot allocation</li>
              <li>Explicit member consent timestamp recorded before pooling</li>
              <li>Independent verification records with source, checked date &amp; expiry</li>
              <li>Deterministic matching explains reasons, missing info &amp; limitations</li>
            </ul>
            <div className="btn-row">
              <Link href="/lanes/in-ae" className="btn btn-primary">
                <Globe2 size={16} aria-hidden="true" />
                {t.laneExploreBtn}
              </Link>
              <Link href="/intelligence" className="btn btn-secondary">
                <Sparkles size={16} aria-hidden="true" />
                {t.laneCostBtn}
              </Link>
            </div>
          </div>
          <div className="editorial-photo">
            <img
              src="/images/packhouse-crates.jpg"
              alt="Fresh graded green Cavendish banana hands packed in clean export cartons inside a packhouse"
            />
          </div>
        </div>
      </section>

      {/* How Verification & Deterministic Intelligence Work */}
      <section className="section section-subtle" aria-labelledby="trust-heading">
        <div className="container stack-lg">
          <div style={{ maxWidth: '64ch' }}>
            <p className="eyebrow">{t.principlesEyebrow}</p>
            <h2 id="trust-heading" className="section-title">{t.principlesTitle}</h2>
          </div>
          <div className="grid-3">
            <div className="card stack-sm">
              <Users size={22} aria-hidden="true" style={{ color: 'var(--forest)' }} />
              <h3 className="card-title">{t.p1Title}</h3>
              <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>{t.p1Body}</p>
            </div>
            <div className="card stack-sm">
              <ShieldCheck size={22} aria-hidden="true" style={{ color: 'var(--forest)' }} />
              <h3 className="card-title">{t.p2Title}</h3>
              <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>{t.p2Body}</p>
            </div>
            <div className="card stack-sm">
              <Leaf size={22} aria-hidden="true" style={{ color: 'var(--forest)' }} />
              <h3 className="card-title">{t.p3Title}</h3>
              <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>{t.p3Body}</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
