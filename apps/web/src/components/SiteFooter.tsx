import React from 'react';
import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="stack-sm">
            <div className="row-wrap">
              <img src="/assets/brand-mark-on-dark.svg" alt="" width={34} height={34} />
              <span className="font-display" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#f5f7f2' }}>
                Farmer-to-World
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#c4dbd0', maxWidth: '38ch' }}>
              Working title for an independent B2B agricultural marketplace facilitator connecting farmers, FPOs, buyers, and exporters. No escrow or payment custody.
            </p>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#9ebcb0' }}>
              Support placeholder: <code>[OWNER_SUPPORT_EMAIL]</code>
            </p>
          </div>

          <div>
            <h2 className="footer-heading">Marketplace</h2>
            <ul className="footer-links">
              <li><Link href="/categories">Browse Categories</Link></li>
              <li><Link href="/catalog">Crop Catalog</Link></li>
              <li><Link href="/demands">Buyer Demands (RFQs)</Link></li>
              <li><Link href="/suppliers">Supplier Directory</Link></li>
              <li><Link href="/lanes/in-ae">India → UAE Trade Lane</Link></li>
              <li><Link href="/intelligence">Trade Intelligence</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="footer-heading">Workspaces</h2>
            <ul className="footer-links">
              <li><Link href="/farmer">Farmer Portal</Link></li>
              <li><Link href="/buyer">Buyer Portal</Link></li>
              <li><Link href="/fpo">FPO Aggregation</Link></li>
              <li><Link href="/trade">Trade &amp; Orders</Link></li>
              <li><Link href="/partners">Service Partners</Link></li>
              <li><Link href="/admin">Admin &amp; Moderation</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="footer-heading">Compliance &amp; Safety</h2>
            <ul className="footer-links">
              <li><Link href="/about">About &amp; Facilitator Model</Link></li>
              <li><Link href="/privacy">Privacy Policy</Link></li>
              <li><Link href="/terms">Terms of Service</Link></li>
              <li><Link href="/support">Help &amp; Support</Link></li>
              <li><Link href="/delete-account">Delete Account</Link></li>
              <li><a href="/policy/privacy.html">Static Play Store Policy HTML</a></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; 2026 [OWNER_LEGAL_NAME_OR_ENTITY] · Farmer-to-World (working title)</span>
          <span>No paid AI APIs · No escrow/payment custody · Zero tracking cookies</span>
        </div>
      </div>
    </footer>
  );
}
