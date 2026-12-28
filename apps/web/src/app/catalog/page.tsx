'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Bookmark, Search } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, countryLabel, formatMoney, formatQuantity } from '@/lib/api';
import { EmptyState, ErrorState, LoadingCards } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import type { CropCategory, Listing, PaginatedResponse } from '@/lib/types';

function CatalogContent() {
  const { user } = useApp();
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const initialCat = searchParams.get('category') ?? '';

  const [q, setQ] = useState(initialQ);
  const [category, setCategory] = useState(initialCat);
  const [grade, setGrade] = useState('');
  const [originCountry, setOriginCountry] = useState('');
  const [categories, setCategories] = useState<CropCategory[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  async function handleSaveSearch() {
    if (!user) {
      setSaveMsg('Sign in to save searches and trade alerts.');
      return;
    }
    setSaveMsg(null);
    try {
      await apiRequest('/api/v1/saved-searches', {
        method: 'POST',
        body: {
          name: [q.trim() || 'All crops', category, originCountry].filter(Boolean).join(' · '),
          query: q.trim() || undefined,
          category_slug: category || undefined,
          origin_country: originCountry.trim().toUpperCase() || undefined,
        },
      });
      setSaveMsg('Search saved! View it under Buyer Workspace → Saved Searches.');
    } catch (err) {
      setSaveMsg(err instanceof ApiError ? err.detail : 'Could not save search right now.');
    }
  }

  async function loadCategories() {
    try {
      const data = await apiRequest<CropCategory[]>('/api/v1/catalog/categories', { auth: false });
      setCategories(data);
    } catch {
      // optional filter list
    }
  }

  async function fetchListings(overrides?: { q?: string; category?: string; grade?: string; origin?: string }) {
    setLoading(true);
    setError(null);
    const search = overrides?.q ?? q;
    const cat = overrides?.category ?? category;
    const gr = overrides?.grade ?? grade;
    const orig = overrides?.origin ?? originCountry;
    try {
      const res = await apiRequest<PaginatedResponse<Listing>>('/api/v1/listings', {
        auth: false,
        query: {
          q: search.trim() || undefined,
          category: cat || undefined,
          grade: gr.trim() || undefined,
          origin_country: orig.trim().toUpperCase() || undefined,
          limit: 40,
        },
      });
      setListings(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to load crop catalog.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCategories();
    void fetchListings({ q: initialQ, category: initialCat });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    void fetchListings();
  }

  return (
    <div className="container page-shell stack-lg">
      <div className="row-between">
        <header>
          <p className="eyebrow">Public Marketplace</p>
          <h1 className="page-title">Crop Catalog</h1>
          <p className="muted" style={{ margin: 0 }}>
            Moderated supply lots published by farmers, FPOs, and exporters. Filter by category, crop, grade, or origin.
          </p>
        </header>
        <div className="row-wrap">
          <Link href="/categories" className="btn btn-secondary btn-sm">Browse Categories</Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleSaveSearch()}>
            <Bookmark size={14} aria-hidden="true" />
            Save this search
          </button>
        </div>
      </div>

      {saveMsg ? <div className="callout callout-info" role="status">{saveMsg}</div> : null}

      {/* Category tabs */}
      <div className="tabs" role="tablist" aria-label="Crop categories">
        <button
          type="button"
          role="tab"
          aria-selected={category === ''}
          className={`tab-btn ${category === '' ? 'active' : ''}`}
          onClick={() => {
            setCategory('');
            void fetchListings({ category: '' });
          }}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={category === cat.slug}
            className={`tab-btn ${category === cat.slug ? 'active' : ''}`}
            onClick={() => {
              setCategory(cat.slug);
              void fetchListings({ category: cat.slug });
            }}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <form onSubmit={handleFilterSubmit} className="filter-bar" aria-label="Filter listings">
        <div className="field" style={{ flex: '2 1 240px' }}>
          <label htmlFor="cat-q">Search crop or variety</label>
          <input
            id="cat-q"
            className="input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. Banana, G9, Nashik"
          />
        </div>
        <div className="field">
          <label htmlFor="cat-grade">Grade</label>
          <input
            id="cat-grade"
            className="input"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            placeholder="e.g. A, Export"
          />
        </div>
        <div className="field" style={{ flex: '0 1 130px' }}>
          <label htmlFor="cat-origin">Origin (ISO)</label>
          <input
            id="cat-origin"
            className="input"
            maxLength={2}
            value={originCountry}
            onChange={(e) => setOriginCountry(e.target.value.toUpperCase())}
            placeholder="IN"
          />
        </div>
        <button type="submit" className="btn btn-primary">
          <Search size={16} aria-hidden="true" />
          Apply filters
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setQ('');
            setCategory('');
            setGrade('');
            setOriginCountry('');
            void fetchListings({ q: '', category: '', grade: '', origin: '' });
          }}
        >
          Reset
        </button>
      </form>

      <div className="row-between">
        <p className="subtle" style={{ margin: 0 }}>
          Showing <strong>{listings.length}</strong> of <strong>{total}</strong> approved listings
        </p>
      </div>

      {loading ? (
        <LoadingCards count={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void fetchListings()} />
      ) : listings.length === 0 ? (
        <EmptyState
          title="No matching crop listings found"
          description="Try clearing filters or broadening your search term."
          actionLabel="Clear Filters"
          onAction={() => {
            setQ('');
            setCategory('');
            setGrade('');
            setOriginCountry('');
            void fetchListings({ q: '', category: '', grade: '', origin: '' });
          }}
        />
      ) : (
        <div className="grid-3">
          {listings.map((item) => (
            <article key={item.id} className="card card-interactive stack-sm">
              <div className="row-between">
                <span className="badge badge-info">{item.category_slug}</span>
                <div className="row-wrap" style={{ gap: 6 }}>
                  {item.is_synthetic ? <span className="badge badge-warn">Synthetic</span> : null}
                  <StatusBadge status={item.status} />
                </div>
              </div>
              <h2 className="card-title">
                <Link href={`/listings/${item.id}`} style={{ color: 'var(--ink)' }}>
                  {item.title}
                </Link>
              </h2>
              <p className="subtle" style={{ margin: 0 }}>
                {item.crop_name}{item.variety ? ` · ${item.variety}` : ''} · Grade {item.grade}
              </p>
              <div className="kv-grid">
                <div className="kv-item">
                  <div className="kv-label">Available</div>
                  <div className="kv-value">{formatQuantity(item.available_quantity, item.unit)}</div>
                </div>
                <div className="kv-item">
                  <div className="kv-label">Price</div>
                  <div className="kv-value">{formatMoney(item.price_per_unit, item.currency_code)}/{item.unit.toUpperCase()}</div>
                </div>
              </div>
              <div className="subtle">
                Seller: {item.seller_name ?? 'Marketplace org'} · {item.origin_region ? `${item.origin_region}, ` : ''}
                {countryLabel(item.origin_country)}
              </div>
              <div className="row-between" style={{ marginTop: 'auto', paddingTop: 6 }}>
                <span className="subtle">MOQ: {item.min_order_quantity ? formatQuantity(item.min_order_quantity, item.unit) : 'Flexible'}</span>
                <Link href={`/listings/${item.id}`} className="btn btn-primary btn-sm">
                  Details
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CatalogPage() {
  return (
    <Suspense fallback={<div className="container page-shell"><LoadingCards count={6} /></div>}>
      <CatalogContent />
    </Suspense>
  );
}
