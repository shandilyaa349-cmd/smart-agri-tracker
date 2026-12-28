'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Layers, Search } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import { EmptyState, ErrorState, LoadingCards } from '@/components/StateViews';
import type { CropCategory } from '@/lib/types';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CropCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadCategories() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<CropCategory[]>('/api/v1/catalog/categories', { auth: false });
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load crop categories.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCategories();
  }, []);

  return (
    <div className="container page-shell stack-lg">
      <div className="row-between">
        <div>
          <p className="eyebrow">Public Marketplace · SCR-002</p>
          <h1 className="page-title">Browse Categories</h1>
          <p className="muted" style={{ margin: 0 }}>
            Explore standardized agricultural commodity groups with HS code references where recorded.
          </p>
        </div>
        <Link href="/catalog" className="btn btn-secondary">
          <Search size={15} aria-hidden="true" />
          Search All Listings
        </Link>
      </div>

      {loading ? (
        <LoadingCards count={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadCategories()} />
      ) : categories.length === 0 ? (
        <EmptyState
          title="No categories registered yet"
          description="Check the catalog or wait for seed categories to load."
          actionLabel="Open Catalog"
          actionHref="/catalog"
        />
      ) : (
        <div className="grid-3">
          {categories.map((cat) => (
            <article key={cat.id} className="card card-interactive stack-sm">
              <div className="row-between">
                <span className="badge badge-info">
                  <Layers size={13} aria-hidden="true" />
                  {cat.slug}
                </span>
                {cat.hs_code ? <span className="mono subtle">HS {cat.hs_code}</span> : null}
              </div>
              <h2 className="card-title">{cat.name}</h2>
              <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                {cat.description ?? 'Agricultural produce lots and buyer RFQs categorized under this group.'}
              </p>
              <div className="row-between" style={{ marginTop: 'auto', paddingTop: 10 }}>
                <Link href={`/catalog?category=${encodeURIComponent(cat.slug)}`} className="btn btn-primary btn-sm">
                  View listings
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
