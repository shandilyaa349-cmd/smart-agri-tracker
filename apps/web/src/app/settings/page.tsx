'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, KeyRound, MailPlus, Shield, Trash2, User } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError, countryLabel, formatDate } from '@/lib/api';
import { AuthGate } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import type { MfaSetupResponse, Organization, OrgInvite, UserBlock } from '@/lib/types';

export default function SettingsPage() {
  const { user, authLoading, refreshUser, logout, primaryOrgId } = useApp();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('IN');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState('farm');
  const [orgRegion, setOrgRegion] = useState('');
  const [orgMsg, setOrgMsg] = useState<string | null>(null);

  // Double-opt-in org invites
  const [invites, setInvites] = useState<OrgInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'farmer' | 'fpo_manager' | 'buyer' | 'exporter'>('farmer');
  const [acceptToken, setAcceptToken] = useState('');
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [inviteDevToken, setInviteDevToken] = useState<string | null>(null);

  // TOTP MFA (RFC 6238)
  const [mfaSetup, setMfaSetup] = useState<MfaSetupResponse | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaMsg, setMfaMsg] = useState<string | null>(null);
  const [mfaBusy, setMfaBusy] = useState(false);

  const [blocks, setBlocks] = useState<UserBlock[]>([]);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || '');
    setPhone(user.phone || '');
    setCountryCode(user.country_code || 'IN');
    void apiRequest<Organization[]>('/api/v1/organizations').then(setOrgs).catch(() => {});
    void apiRequest<UserBlock[]>('/api/v1/blocks').then(setBlocks).catch(() => {});
    void apiRequest<OrgInvite[]>('/api/v1/organizations/invites/mine')
      .then((d) => setInvites(Array.isArray(d) ? d : []))
      .catch(() => setInvites([]));
  }, [user]);

  if (authLoading) return <div className="container page-shell"><div className="skeleton" style={{ height: 220 }} /></div>;
  if (!user) return <AuthGate roleLabel="Settings" />;

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    try {
      await apiRequest('/api/v1/me', {
        method: 'PATCH',
        body: { full_name: fullName.trim(), phone: phone.trim() || null, country_code: countryCode.trim().toUpperCase() },
      });
      await refreshUser();
      setProfileMsg('Profile updated.');
    } catch (err) {
      setProfileMsg(err instanceof ApiError ? err.detail : 'Could not update profile.');
    }
  }

  async function createOrg(e: React.FormEvent) {
    e.preventDefault();
    setOrgMsg(null);
    try {
      await apiRequest('/api/v1/organizations', {
        method: 'POST',
        body: {
          name: orgName.trim(),
          org_type: orgType,
          country_code: countryCode.trim().toUpperCase() || 'IN',
          state_region: orgRegion.trim() || undefined,
        },
      });
      setOrgName('');
      setOrgRegion('');
      const refreshed = await apiRequest<Organization[]>('/api/v1/organizations');
      setOrgs(refreshed);
      await refreshUser();
      setOrgMsg('Organization created.');
    } catch (err) {
      setOrgMsg(err instanceof ApiError ? err.detail : 'Could not create organization.');
    }
  }

  async function sendOrgInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryOrgId) {
      setInviteMsg('Create an organization first.');
      return;
    }
    setInviteMsg(null);
    setInviteDevToken(null);
    try {
      const res = await apiRequest<{ message?: string; status?: string; adapter?: string; dev_token?: string }>(
        `/api/v1/organizations/${encodeURIComponent(primaryOrgId)}/invites`,
        {
          method: 'POST',
          body: { email: inviteEmail.trim(), role: inviteRole },
        }
      );
      setInviteEmail('');
      if (res.dev_token) setInviteDevToken(res.dev_token);
      setInviteMsg(res.message ?? `Invite submitted (${res.adapter ?? res.status ?? 'ok'}).`);
    } catch (err) {
      setInviteMsg(err instanceof ApiError ? err.detail : 'Could not send invite.');
    }
  }

  async function acceptOrgInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptToken.trim()) return;
    setInviteMsg(null);
    try {
      await apiRequest('/api/v1/organizations/invites/accept', {
        method: 'POST',
        body: { token: acceptToken.trim() },
      });
      setAcceptToken('');
      setInviteMsg('Invitation accepted! Organization membership updated.');
      await refreshUser();
      const refreshed = await apiRequest<Organization[]>('/api/v1/organizations');
      setOrgs(refreshed);
      const inv = await apiRequest<OrgInvite[]>('/api/v1/organizations/invites/mine');
      setInvites(Array.isArray(inv) ? inv : []);
    } catch (err) {
      setInviteMsg(err instanceof ApiError ? err.detail : 'Could not accept invite token.');
    }
  }

  async function handleMfaSetup() {
    setMfaBusy(true);
    setMfaMsg(null);
    try {
      const res = await apiRequest<MfaSetupResponse>('/api/v1/auth/mfa/setup', { method: 'POST', body: {} });
      setMfaSetup(res);
      setMfaMsg('Scan the URI or enter the secret in your authenticator app, then verify a 6-digit code below.');
    } catch (err) {
      setMfaMsg(err instanceof ApiError ? err.detail : 'Could not initialize TOTP MFA.');
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleMfaVerify(e: React.FormEvent) {
    e.preventDefault();
    setMfaBusy(true);
    setMfaMsg(null);
    try {
      await apiRequest('/api/v1/auth/mfa/verify', { method: 'POST', body: { code: mfaCode.trim() } });
      setMfaCode('');
      setMfaSetup(null);
      await refreshUser();
      setMfaMsg('TOTP MFA enabled successfully.');
    } catch (err) {
      setMfaMsg(err instanceof ApiError ? err.detail : 'Invalid 6-digit MFA code.');
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleMfaDisable() {
    setMfaBusy(true);
    setMfaMsg(null);
    try {
      await apiRequest('/api/v1/auth/mfa/disable', { method: 'POST', body: { code: mfaCode.trim() || undefined } });
      setMfaCode('');
      await refreshUser();
      setMfaMsg('TOTP MFA disabled.');
    } catch (err) {
      setMfaMsg(err instanceof ApiError ? err.detail : 'Could not disable MFA (provide current 6-digit code if required).');
    } finally {
      setMfaBusy(false);
    }
  }

  async function unblock(blockedUserId: string) {
    try {
      await apiRequest(`/api/v1/blocks/${encodeURIComponent(blockedUserId)}`, { method: 'DELETE' });
      setBlocks((prev) => prev.filter((b) => b.blocked_user_id !== blockedUserId));
    } catch {
      // ignore
    }
  }

  return (
    <div className="container page-shell stack-lg">
      <header>
        <p className="eyebrow">Account Management</p>
        <h1 className="page-title">Settings</h1>
        <p className="muted" style={{ margin: 0 }}>
          Manage your profile, organizations, double-opt-in invites, TOTP MFA security, blocked users, and account deletion.
        </p>
      </header>

      <div className="grid-2">
        <section className="card stack-md">
          <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <User size={18} aria-hidden="true" />
            Profile
          </h2>
          <form onSubmit={saveProfile} className="form-stack">
            <div className="field">
              <label htmlFor="st-name">Full name</label>
              <input id="st-name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="st-email">Email</label>
              <input id="st-email" className="input" value={user.email} disabled />
              <span className="field-hint">
                {user.email_verified ? 'Email verified' : <Link href="/auth/verify-email">Verify your email →</Link>}
              </span>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="st-phone">Phone</label>
                <input id="st-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="st-country">Country</label>
                <input id="st-country" className="input" maxLength={2} value={countryCode} onChange={(e) => setCountryCode(e.target.value.toUpperCase())} />
              </div>
            </div>
            {profileMsg ? <div className="callout callout-info" role="status">{profileMsg}</div> : null}
            <button type="submit" className="btn btn-primary">Save Profile</button>
          </form>
        </section>

        <section className="card stack-md">
          <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Building2 size={18} aria-hidden="true" />
            Organizations
          </h2>
          {orgs.length === 0 ? (
            <p className="subtle" style={{ margin: 0 }}>No organizations linked yet.</p>
          ) : (
            <div className="stack-sm">
              {orgs.map((o) => (
                <div key={o.id} className="kv-item row-between">
                  <div>
                    <strong>{o.name}</strong>
                    <div className="subtle">{o.org_type.toUpperCase()} · {o.state_region ? `${o.state_region}, ` : ''}{countryLabel(o.country_code)}</div>
                  </div>
                  <StatusBadge status={o.verification_status} />
                </div>
              ))}
            </div>
          )}
          <hr className="divider" />
          <form onSubmit={createOrg} className="form-stack">
            <h3 style={{ fontSize: '1rem', margin: 0 }}>Add organization</h3>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="org-name">Name</label>
                <input id="org-name" className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} required minLength={2} />
              </div>
              <div className="field">
                <label htmlFor="org-type">Type</label>
                <select id="org-type" className="select" value={orgType} onChange={(e) => setOrgType(e.target.value)}>
                  <option value="farm">Farm</option>
                  <option value="fpo">FPO</option>
                  <option value="buyer">Buyer</option>
                  <option value="exporter">Exporter</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="org-reg">State / Region</label>
              <input id="org-reg" className="input" value={orgRegion} onChange={(e) => setOrgRegion(e.target.value)} placeholder="e.g. Maharashtra" />
            </div>
            {orgMsg ? <div className="callout callout-info" role="status">{orgMsg}</div> : null}
            <button type="submit" className="btn btn-secondary">Create Organization</button>
          </form>
        </section>
      </div>

      {/* Stage 3: Org Invites + TOTP MFA */}
      <div className="grid-2">
        <section className="card stack-md">
          <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MailPlus size={18} aria-hidden="true" />
            Organization Invites (Double Opt-In)
          </h2>
          {inviteMsg ? <div className="callout callout-info" role="status">{inviteMsg}</div> : null}
          {inviteDevToken ? (
            <div className="callout callout-warn stack-sm" style={{ fontSize: '0.82rem' }}>
              <span>Local dev invite token:</span>
              <code style={{ wordBreak: 'break-all' }}>{inviteDevToken}</code>
            </div>
          ) : null}

          <form onSubmit={sendOrgInvite} className="form-stack">
            <h3 style={{ fontSize: '0.96rem', margin: 0 }}>Send invite to primary org</h3>
            <div className="form-grid-2">
              <div className="field"><label htmlFor="inv-em">Email</label><input id="inv-em" className="input" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} required /></div>
              <div className="field"><label htmlFor="inv-rl">Role</label><select id="inv-rl" className="select" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as typeof inviteRole)}><option value="farmer">Farmer</option><option value="fpo_manager">FPO Manager</option><option value="buyer">Buyer</option><option value="exporter">Exporter</option></select></div>
            </div>
            <button type="submit" className="btn btn-secondary btn-sm">Send Invite</button>
          </form>

          <hr className="divider" />
          <form onSubmit={acceptOrgInvite} className="form-stack">
            <h3 style={{ fontSize: '0.96rem', margin: 0 }}>Accept invite token</h3>
            <div className="row-wrap" style={{ flexWrap: 'nowrap' }}>
              <input className="input" value={acceptToken} onChange={(e) => setAcceptToken(e.target.value)} placeholder="Paste invite token…" required />
              <button type="submit" className="btn btn-primary btn-sm">Accept</button>
            </div>
          </form>

          {invites.length > 0 ? (
            <div className="stack-sm">
              <strong style={{ fontSize: '0.86rem' }}>Pending Invites ({invites.length})</strong>
              {invites.map((inv) => (
                <div key={inv.id} className="kv-item row-between">
                  <div>
                    <strong>{inv.organization_name ?? inv.organization_id}</strong>
                    <div className="subtle">{inv.role} · {formatDate(inv.expires_at ?? inv.created_at)}</div>
                  </div>
                  <StatusBadge status={inv.status} />
                </div>
              ))}
            </div>
          ) : null}
        </section>

        <section className="card stack-md">
          <div className="row-between">
            <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <KeyRound size={18} aria-hidden="true" />
              Two-Factor Auth (TOTP MFA)
            </h2>
            <StatusBadge status={user.mfa_enabled ? 'active' : 'pending'} label={user.mfa_enabled ? 'Enabled' : 'Off'} />
          </div>
          <p className="subtle" style={{ margin: 0 }}>
            Standards-based RFC 6238 TOTP (zero paid SMS APIs). Works with any authenticator app.
          </p>
          {mfaMsg ? <div className="callout callout-info" role="status">{mfaMsg}</div> : null}

          {!user.mfa_enabled && !mfaSetup ? (
            <button type="button" className="btn btn-primary" onClick={() => void handleMfaSetup()} disabled={mfaBusy} style={{ alignSelf: 'flex-start' }}>
              {mfaBusy ? 'Setting up…' : 'Enable TOTP MFA'}
            </button>
          ) : null}

          {mfaSetup ? (
            <div className="stack-sm kv-item">
              <div className="subtle">Add this secret once (hidden after verification):</div>
              {mfaSetup.secret ? <code style={{ wordBreak: 'break-all' }}>{mfaSetup.secret}</code> : null}
              {mfaSetup.otpauth_uri || mfaSetup.otpauth_url ? (
                <code style={{ wordBreak: 'break-all', fontSize: '0.76rem' }}>{mfaSetup.otpauth_uri ?? mfaSetup.otpauth_url}</code>
              ) : null}
              <form onSubmit={handleMfaVerify} className="row-wrap" style={{ flexWrap: 'nowrap', marginTop: 6 }}>
                <input className="input mono" inputMode="numeric" maxLength={6} value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} placeholder="123456" required />
                <button type="submit" className="btn btn-primary btn-sm" disabled={mfaBusy}>Verify</button>
              </form>
            </div>
          ) : null}

          {user.mfa_enabled ? (
            <div className="form-stack">
              <div className="field">
                <label htmlFor="mfa-dis-code">6-digit code to disable MFA (required)</label>
                <input id="mfa-dis-code" className="input mono" inputMode="numeric" maxLength={6} value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} placeholder="123456" required />
              </div>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleMfaDisable()} disabled={mfaBusy || mfaCode.trim().length !== 6} style={{ alignSelf: 'flex-start' }}>
                Disable MFA
              </button>
            </div>
          ) : null}
        </section>
      </div>

      <div className="grid-2">
        <section className="card stack-md">
          <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={18} aria-hidden="true" />
            Blocked Users &amp; Safety
          </h2>
          {blocks.length === 0 ? (
            <p className="subtle" style={{ margin: 0 }}>You have not blocked any users.</p>
          ) : (
            <div className="stack-sm">
              {blocks.map((b) => (
                <div key={b.id} className="kv-item row-between">
                  <div>
                    <code style={{ fontSize: '0.82rem' }}>{b.blocked_user_id}</code>
                    {b.reason ? <div className="subtle">{b.reason}</div> : null}
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void unblock(b.blocked_user_id)}>
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="btn-row">
            <Link href="/auth/forgot-password" className="btn btn-secondary btn-sm">Reset Password</Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void logout()}>Sign out</button>
          </div>
        </section>

        <section className="card stack-md" style={{ borderColor: 'color-mix(in srgb, var(--danger-ink) 30%, var(--border))' }}>
          <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--danger-ink)' }}>
            <Trash2 size={18} aria-hidden="true" />
            Danger Zone: Delete Account
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            Permanently anonymize your personal profile, revoke all tokens, and de-list active offerings using the Google Play compliant deletion workflow.
          </p>
          <Link href="/delete-account" className="btn btn-danger" style={{ alignSelf: 'flex-start' }}>
            Proceed to Delete Account
          </Link>
        </section>
      </div>
    </div>
  );
}
