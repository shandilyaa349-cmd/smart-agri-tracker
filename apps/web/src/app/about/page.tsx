import React from 'react';
import Link from 'next/link';
import { Scale, ShieldCheck, Sparkles, Users } from 'lucide-react';

export const metadata = {
  title: 'About & Facilitator Model',
  description: 'How Farmer-to-World connects farmers, FPOs, buyers, and exporters without escrow, payment custody, or unverified badges.',
};

export default function AboutPage() {
  return (
    <div className="container page-shell stack-lg">
      <header style={{ maxWidth: '70ch' }}>
        <p className="eyebrow">Working Title · Pre-Launch</p>
        <h1 className="page-title">About Farmer-to-World</h1>
        <p className="muted" style={{ fontSize: '1.05rem' }}>
          Farmer-to-World is a free, transparent B2B agricultural software facilitator designed to help smallholder farmers, Farmer Producer Organizations (FPOs), domestic buyers, and global importers organize real trade records cleanly.
        </p>
      </header>

      <div className="grid-2">
        <article className="card stack-sm">
          <Scale size={22} aria-hidden="true" style={{ color: 'var(--forest)' }} />
          <h2 className="card-title">Facilitator-Only Model</h2>
          <p className="muted" style={{ margin: 0 }}>
            We do not buy, sell, broker, insure, transport, or lend. All payments, contracts, customs clearance, and physical inspections happen directly between counterparties outside the platform. Order records inside the app are manual status trackers only (<code>is_escrow: false</code>).
          </p>
        </article>
        <article className="card stack-sm">
          <ShieldCheck size={22} aria-hidden="true" style={{ color: 'var(--forest)' }} />
          <h2 className="card-title">Honest Verification &amp; Data</h2>
          <p className="muted" style={{ margin: 0 }}>
            We display zero fake buyer counts, zero unverified government seals, and zero fabricated live shipment feeds. Fixture records used in testing are labeled <strong>Synthetic</strong>, and verification entries explicitly disclose source, scope, checked date, and expiry.
          </p>
        </article>
        <article className="card stack-sm">
          <Users size={22} aria-hidden="true" style={{ color: 'var(--forest)' }} />
          <h2 className="card-title">Consent-Backed FPO Pooling</h2>
          <p className="muted" style={{ margin: 0 }}>
            Smallholder supply is combined into export-scale pooled lots only after recording explicit member consent. Transactional database guards enforce anti-oversell checks on every allocation and maintain an immutable quantity ledger.
          </p>
        </article>
        <article className="card stack-sm">
          <Sparkles size={22} aria-hidden="true" style={{ color: 'var(--forest)' }} />
          <h2 className="card-title">Deterministic Trade Intelligence</h2>
          <p className="muted" style={{ margin: 0 }}>
            Our eight assistant modules (Crop Draft, RFQ Assist, Match Explainer, Source Research, Compliance Checklist, Landed-Cost Estimator, Message Draft, Report Generator) run deterministic local logic — <strong>no paid AI API required</strong> — and never auto-publish or auto-send without human review.
          </p>
        </article>
      </div>

      <section className="card stack-md">
        <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Compliance &amp; Policy Links</h2>
        <div className="btn-row">
          <Link href="/privacy" className="btn btn-secondary">Privacy Policy</Link>
          <Link href="/terms" className="btn btn-secondary">Terms of Service</Link>
          <Link href="/support" className="btn btn-secondary">Help &amp; Support</Link>
          <Link href="/delete-account" className="btn btn-danger">Delete Account</Link>
          <a href="/policy/index.html" className="btn btn-ghost">Static Play Store HTML Archive</a>
        </div>
      </section>
    </div>
  );
}
