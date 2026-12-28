import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for Farmer-to-World aligned with Google Play Data Safety and India DPDP Act 2023 awareness.',
};

export default function PrivacyPage() {
  return (
    <>
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow">Legal &amp; Data Protection</p>
          <h1 className="page-title">Privacy Policy</h1>
          <p className="muted" style={{ margin: 0 }}>
            How Farmer-to-World (working title) handles account, agricultural listing, messaging, safety, and offline draft information.
          </p>
          <div className="meta-chips">
            <span className="badge badge-warn">Pre-launch draft pending owner legal review</span>
            <span className="badge badge-neutral">Last updated: 27 December 2026</span>
            <span className="badge badge-info">Applies to: Android app &amp; web app</span>
          </div>
        </div>
      </section>

      <div className="container doc-layout">
        <aside className="doc-toc" aria-label="Table of contents">
          <h2 style={{ fontSize: '1rem', marginBottom: 4 }}>On this page</h2>
          <ul>
            <li><a href="#who-we-are">1. Who we are</a></li>
            <li><a href="#data-we-collect">2. Data we collect</a></li>
            <li><a href="#data-we-do-not-collect">3. Data we do not collect</a></li>
            <li><a href="#how-we-use-data">4. How we use data</a></li>
            <li><a href="#sharing-visibility">5. Sharing &amp; visibility</a></li>
            <li><a href="#offline-drafts">6. Offline drafts &amp; storage</a></li>
            <li><a href="#security">7. Security safeguards</a></li>
            <li><a href="#retention-deletion">8. Retention &amp; deletion</a></li>
            <li><a href="#dpdp-rights">9. DPDP Act 2023 rights</a></li>
            <li><a href="#children">10. Children&apos;s privacy</a></li>
            <li><a href="#contact">11. Contact &amp; grievance</a></li>
          </ul>
        </aside>

        <article className="prose">
          <div className="callout callout-warn">
            <div>
              <p className="callout-title">Owner placeholders prior to public launch</p>
              <p style={{ margin: 0 }}>
                Replace <code>[OWNER_LEGAL_NAME_OR_ENTITY]</code>, <code>[OWNER_SUPPORT_EMAIL]</code>, <code>[GRIEVANCE_OFFICER_NAME]</code>, and <code>[OWNER_COUNTRY_OR_JURISDICTION]</code> before publishing on Google Play. Static compliance HTML copy is preserved at <a href="/policy/privacy.html">/policy/privacy.html</a>.
              </p>
            </div>
          </div>

          <h2 id="who-we-are">1. Who we are</h2>
          <p>
            Farmer-to-World (working title) is operated by <code>[OWNER_LEGAL_NAME_OR_ENTITY]</code> acting as the Data Fiduciary for personal data processed through the Farmer-to-World Android application and web marketplace.
          </p>

          <h2 id="data-we-collect">2. Data we collect</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Examples</th>
                  <th>Required / Optional</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Account &amp; authentication</td>
                  <td>Name, email address, hashed password, role, organization membership, refresh tokens.</td>
                  <td>Required to create an account</td>
                </tr>
                <tr>
                  <td>Listings &amp; lots</td>
                  <td>Crop name, variety, decimal quantity, metric unit, currency, harvest window, FPO pooling consent records.</td>
                  <td>Optional until publishing</td>
                </tr>
                <tr>
                  <td>RFQs, quotes &amp; orders</td>
                  <td>Buyer requirements, versioned quotes, sample requests, manual order milestones, disputes, settlements.</td>
                  <td>Optional until participating</td>
                </tr>
                <tr>
                  <td>Messages</td>
                  <td>Direct messages exchanged between participating marketplace accounts.</td>
                  <td>Optional until messaging</td>
                </tr>
                <tr>
                  <td>UGC safety &amp; moderation</td>
                  <td>Reports against listings/messages/users, block lists, moderator review statuses.</td>
                  <td>Generated on report/block</td>
                </tr>
                <tr>
                  <td>Technical logs</td>
                  <td>Timestamps, HTTP status codes, rate-limiting counters, error diagnostics.</td>
                  <td>Automatic on API access</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p><strong>Tracking notice:</strong> This web application does not set advertising cookies, behavioral analytics trackers, or third-party ad scripts.</p>

          <h2 id="data-we-do-not-collect">3. Data we do not collect</h2>
          <ul>
            <li>No contacts, SMS messages, call logs, or phone state reading</li>
            <li>No background GPS or continuous precise device location tracking</li>
            <li>No broad media library scraping</li>
            <li>No bank account numbers, UPI PINs, payment cards, or escrow wallets</li>
            <li>No advertising identifiers (AAID) or third-party ad networks</li>
            <li>No biometric templates transmitted to servers</li>
          </ul>

          <h2 id="how-we-use-data">4. How we use data</h2>
          <p>We process data solely to authenticate accounts, publish moderated listings and RFQs, execute deterministic rule-based matching, deliver participant-isolated quotes/messages, review UGC reports, and process account deletions. We never sell personal data.</p>

          <h2 id="sharing-visibility">5. Sharing &amp; visibility</h2>
          <ul>
            <li><strong>Marketplace-visible:</strong> Approved crop listings, pooled summaries, supplier org names, and open RFQs.</li>
            <li><strong>Participant-isolated:</strong> Private messages, quotes, orders, disputes, settlements, and documents.</li>
            <li><strong>Infrastructure processors:</strong> Live hosting and PostgreSQL provider (<code>[OWNER_HOSTING_PROVIDER_AND_REGION]</code>) solely to run the service.</li>
          </ul>

          <h2 id="offline-drafts">6. Offline drafts &amp; storage</h2>
          <p>The mobile app stores unpublished drafts locally (AsyncStorage) and tokens in Android Keystore-backed <code>expo-secure-store</code>. The web app stores session tokens in browser local storage solely for API authentication and clears them on sign-out or deletion.</p>

          <h2 id="security">7. Security safeguards</h2>
          <ul>
            <li>Production API traffic requires HTTPS (TLS); production builds refuse silent localhost fallback.</li>
            <li>Passwords are stored exclusively as salted cryptographic hashes.</li>
            <li>Access/refresh tokens support rotation and revocation on logout or deletion.</li>
            <li>Authentication endpoints apply rate limiting and strict secret checks.</li>
          </ul>

          <h2 id="retention-deletion">8. Retention &amp; deletion</h2>
          <p>You can delete your account immediately when signed in or prepare a public web deletion request:</p>
          <p><Link href="/delete-account" className="btn btn-primary btn-sm">Open Delete Account Page</Link></p>

          <h2 id="dpdp-rights">9. Your rights (India DPDP Act 2023 awareness)</h2>
          <p>Subject to identity verification and applicable law, users in India may request access, correction, withdrawal of consent, erasure, and grievance redressal through the operator contact below.</p>

          <h2 id="children">10. Children&apos;s privacy</h2>
          <p>Farmer-to-World is strictly for adults (<strong>18+</strong>). We do not knowingly collect data from minors.</p>

          <h2 id="contact">11. Contact &amp; grievance redressal</h2>
          <ul>
            <li><strong>Operator / Data Fiduciary:</strong> <code>[OWNER_LEGAL_NAME_OR_ENTITY]</code></li>
            <li><strong>Privacy &amp; Support Email:</strong> <code>[OWNER_SUPPORT_EMAIL]</code></li>
            <li><strong>Grievance Officer:</strong> <code>[GRIEVANCE_OFFICER_NAME]</code></li>
            <li><strong>Jurisdiction:</strong> <code>[OWNER_COUNTRY_OR_JURISDICTION]</code></li>
          </ul>
        </article>
      </div>
    </>
  );
}
