'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { UserPlus } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError } from '@/lib/api';
import type { PublicRole, TokenResponse } from '@/lib/types';

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { setSession } = useApp();
  const initialRole = (['farmer', 'buyer', 'fpo_manager', 'exporter'].includes(params.get('role') ?? '')
    ? params.get('role')
    : 'farmer') as PublicRole;

  const [role, setRole] = useState<PublicRole>(initialRole);
  const [fullName, setFullName] = useState('');
  const [orgName, setOrgName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('IN');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const tokens = await apiRequest<TokenResponse>('/api/v1/auth/register', {
        method: 'POST',
        auth: false,
        body: {
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          role,
          organization_name: orgName.trim() || undefined,
          country_code: countryCode.trim().toUpperCase() || 'IN',
          phone: phone.trim() || undefined,
        },
      });
      setSession(tokens);
      if (role === 'fpo_manager') router.push('/fpo');
      else if (role === 'buyer') router.push('/buyer');
      else router.push('/farmer');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container page-shell">
      <div className="card stack-md" style={{ maxWidth: 560, marginInline: 'auto' }}>
        <header>
          <p className="eyebrow">Join the Marketplace (18+)</p>
          <h1 className="page-title" style={{ fontSize: '1.85rem' }}>Create free account</h1>
          <p className="muted" style={{ margin: 0 }}>
            Select your primary role. You can add organizations later inside Settings.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field">
            <label htmlFor="reg-role">Primary role</label>
            <div className="grid-2" style={{ gap: 8 }}>
              {(
                [
                  { id: 'farmer', title: 'Farmer / Grower', desc: 'List harvests & match RFQs' },
                  { id: 'fpo_manager', title: 'FPO Manager', desc: 'Pool member lots with consent' },
                  { id: 'buyer', title: 'Buyer / Importer', desc: 'Post RFQs & compare quotes' },
                  { id: 'exporter', title: 'Exporter', desc: 'Source & quote trade lanes' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`card ${role === opt.id ? 'active' : ''}`}
                  style={{
                    textAlign: 'start',
                    padding: '12px',
                    cursor: 'pointer',
                    borderColor: role === opt.id ? 'var(--forest)' : 'var(--border)',
                    background: role === opt.id ? 'var(--forest-soft)' : 'var(--bg-elevated)',
                  }}
                  aria-pressed={role === opt.id}
                  onClick={() => setRole(opt.id)}
                >
                  <strong style={{ display: 'block', fontSize: '0.92rem' }}>{opt.title}</strong>
                  <span className="subtle" style={{ fontSize: '0.78rem' }}>{opt.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="reg-name">Full name</label>
              <input id="reg-name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />
            </div>
            <div className="field">
              <label htmlFor="reg-org">Organization / Farm name</label>
              <input id="reg-org" className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="e.g. Sahyadri Agro Farm" />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="reg-email">Email address</label>
              <input id="reg-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="reg-country">Country (ISO-2)</label>
              <input id="reg-country" className="input" maxLength={2} value={countryCode} onChange={(e) => setCountryCode(e.target.value.toUpperCase())} required />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="reg-phone">Phone (optional)</label>
              <input id="reg-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91…" />
            </div>
            <div className="field">
              <label htmlFor="reg-password">Password (min 8 chars)</label>
              <input id="reg-password" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </div>
          </div>

          {error ? (
            <div className="callout callout-danger" role="alert" style={{ padding: '10px 12px' }}>
              <span>{error}</span>
            </div>
          ) : null}

          <p className="subtle" style={{ margin: 0 }}>
            By registering you confirm you are 18+ and agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
          </p>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            <UserPlus size={16} aria-hidden="true" />
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <div className="subtle" style={{ textAlign: 'center' }}>
          Already registered? <Link href="/auth/login">Sign in</Link>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="container page-shell"><div className="skeleton" style={{ height: 320 }} /></div>}>
      <RegisterForm />
    </Suspense>
  );
}
