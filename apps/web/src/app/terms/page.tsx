import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Terms of Service',
  description: 'Terms of Service covering facilitator-only model, agricultural scope, and UGC safety rules.',
};

export default function TermsPage() {
  return (
    <>
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow">Platform Rules &amp; Boundaries</p>
          <h1 className="page-title">Terms of Service</h1>
          <p className="muted" style={{ margin: 0 }}>
            Rules governing use of Farmer-to-World (working title), including our facilitator-only model and UGC moderation standards.
          </p>
          <div className="meta-chips">
            <span className="badge badge-warn">Pre-launch draft pending legal review</span>
            <span className="badge badge-neutral">Applies to users 18+</span>
          </div>
        </div>
      </section>

      <div className="container doc-layout">
        <aside className="doc-toc" aria-label="Table of contents">
          <h2 style={{ fontSize: '1rem', marginBottom: 4 }}>On this page</h2>
          <ul>
            <li><a href="#facilitator">1. Facilitator-only model</a></li>
            <li><a href="#eligibility">2. Eligibility &amp; accounts</a></li>
            <li><a href="#agri-scope">3. Agricultural-only scope</a></li>
            <li><a href="#prohibited">4. Prohibited conduct</a></li>
            <li><a href="#ugc">5. UGC moderation &amp; blocking</a></li>
            <li><a href="#orders">6. Matching, quotes &amp; orders</a></li>
            <li><a href="#termination">7. Suspension &amp; deletion</a></li>
            <li><a href="#disclaimers">8. Disclaimers</a></li>
          </ul>
        </aside>

        <article className="prose">
          <div className="callout callout-warn">
            <div>
              <p className="callout-title">Draft notice</p>
              <p style={{ margin: 0 }}>
                Replace bracketed placeholders before production release. Static HTML copy is preserved at <a href="/policy/terms.html">/policy/terms.html</a>.
              </p>
            </div>
          </div>

          <h2 id="facilitator">1. Facilitator-only model (no escrow or payment custody)</h2>
          <p>Farmer-to-World provides software tools for listing agricultural produce, pooling lots with member consent, publishing RFQs, exchanging versioned quotes, and recording manual status notes. We are not a buyer, seller, broker, freight forwarder, lender, or escrow provider. All commercial payments occur off-platform.</p>

          <h2 id="eligibility">2. Eligibility &amp; accounts</h2>
          <p>You must be at least 18 years old and legally able to enter business agreements. FPO managers must obtain explicit member consent before pooling any farmer&apos;s crop lot.</p>

          <h2 id="agri-scope">3. Agricultural-only scope</h2>
          <p>Listings, RFQs, quotes, and trade documents are restricted to lawful agricultural produce, primary commodities, and closely related trade specifications.</p>

          <h2 id="prohibited">4. Prohibited content &amp; conduct</h2>
          <ul>
            <li>Fraudulent quantities, pricing, origin claims, or fabricated buyer purchase orders</li>
            <li>Fake government badges, forged phytosanitary certificates, or falsified lab reports</li>
            <li>Non-agricultural, illegal, or hazardous goods</li>
            <li>Harassment, spam, phishing links, or posting private payment credentials (UPI PINs, card numbers)</li>
          </ul>

          <h2 id="ugc">5. UGC moderation, reporting &amp; blocking</h2>
          <p>Users may report objectionable listings, RFQs, messages, or accounts directly in-app or on the web. Reported items enter the moderator queue. Users can also block other accounts to prevent direct interaction.</p>

          <h2 id="orders">6. Deterministic matching, quotes &amp; manual orders</h2>
          <p>Matching suggestions and deterministic trade intelligence outputs (<code>provider: deterministic-local</code>) are informational aids requiring human review — never binding offers or guarantees. Accepting a quote creates a manual order status record only.</p>

          <h2 id="termination">7. Suspension &amp; voluntary deletion</h2>
          <p>We may restrict or terminate accounts that violate these Terms. You can close your account voluntarily at any time via <Link href="/delete-account">/delete-account</Link> or inside the mobile app.</p>

          <h2 id="disclaimers">8. Disclaimers &amp; contact</h2>
          <p>Provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of buyer/seller solvency, yield accuracy, or regulatory compliance. Support: <code>[OWNER_SUPPORT_EMAIL]</code>.</p>
        </article>
      </div>
    </>
  );
}
