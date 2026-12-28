import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Help & Support',
  description: 'Role guides, abuse reporting, technical help, and accessibility statement for Farmer-to-World.',
};

export default function SupportPage() {
  return (
    <div className="container page-shell stack-lg">
      <header>
        <p className="eyebrow">Guidance &amp; Assistance</p>
        <h1 className="page-title">Help &amp; Support</h1>
        <p className="muted" style={{ margin: 0 }}>
          Practical guides for farmers, FPO managers, buyers, and exporters — plus safety reporting and accessibility commitments.
        </p>
        <div className="meta-chips">
          <span className="badge badge-neutral">Email placeholder: [OWNER_SUPPORT_EMAIL]</span>
          <span className="badge badge-neutral">Static HTML: /policy/support.html</span>
        </div>
      </header>

      <div className="grid-3">
        <article className="card stack-sm">
          <span className="eyebrow">Farmer Guide</span>
          <h2 className="card-title">List crops &amp; match RFQs</h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
            Open the <Link href="/farmer">Farmer Workspace</Link> to register farms, log crop lots with decimal quantities and metric units, review matching buyer RFQs, and respond with versioned quotes.
          </p>
        </article>
        <article className="card stack-sm">
          <span className="eyebrow">Buyer Guide</span>
          <h2 className="card-title">Post RFQs &amp; compare quotes</h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
            Use <Link href="/buyer">Buyer Workspace</Link> to publish structured RFQs, inspect deterministic match reasons and limitations, request samples, save suppliers, and accept quotes atomically.
          </p>
        </article>
        <article className="card stack-sm">
          <span className="eyebrow">FPO Guide</span>
          <h2 className="card-title">Pool supply with consent</h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
            Manage members, explicit contribution consent, transactional anti-oversell allocation, collection weights, grading inspections, and member reconciliation in <Link href="/fpo">FPO Workspace</Link>.
          </p>
        </article>
      </div>

      <div className="grid-2">
        <article className="card stack-sm">
          <h2 className="card-title">Reporting abuse or misleading listings</h2>
          <ol className="muted" style={{ margin: 0, paddingInlineStart: 20 }}>
            <li>Open the listing, RFQ, or conversation thread.</li>
            <li>Select <strong>Report</strong> and choose the closest safety reason.</li>
            <li>Submit factual details — the item enters the moderator queue.</li>
            <li>Use <strong>Block User</strong> in Trade → Inbox to stop direct contact.</li>
          </ol>
        </article>
        <article className="card stack-sm" id="accessibility">
          <h2 className="card-title">Accessibility statement</h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
            Designed to meet WCAG 2.1 Level AA principles: AA/AAA contrast across Mist Light and Analyst Dark modes, minimum 44px touch targets, non-color icon+text status badges, keyboard focus outlines, skip links, and RTL Arabic layout support.
          </p>
        </article>
      </div>

      <div className="btn-row">
        <Link href="/delete-account" className="btn btn-danger">Account Deletion</Link>
        <Link href="/privacy" className="btn btn-secondary">Privacy Policy</Link>
        <Link href="/terms" className="btn btn-secondary">Terms of Service</Link>
      </div>
    </div>
  );
}
