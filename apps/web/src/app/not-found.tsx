import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container page-shell">
      <div className="state-box stack-md" style={{ maxWidth: 540, marginInline: 'auto', alignItems: 'center' }}>
        <p className="eyebrow" style={{ margin: 0 }}>404 · Page not found</p>
        <h1 style={{ margin: 0, fontSize: '1.8rem' }}>We couldn&apos;t find that page</h1>
        <p className="muted" style={{ margin: 0 }}>
          Check the URL or jump back to the marketplace catalog, open buyer RFQs, or your role workspace.
        </p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <Link href="/" className="btn btn-primary">Go Home</Link>
          <Link href="/catalog" className="btn btn-secondary">Browse Catalog</Link>
        </div>
      </div>
    </div>
  );
}
