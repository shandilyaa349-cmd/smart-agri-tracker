import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FarmerToWorldClient } from '../src';

describe('Stage 3 API Client Methods', () => {
  it('sends FormData without forcing JSON Content-Type and builds safe download URL', async () => {
    let seenContentType: string | null = 'unset';
    let seenBodyIsFormData = false;
    let seenUrl = '';
    const client = new FarmerToWorldClient({
      baseUrl: 'https://api.example.com',
      isDev: false,
      fetchImpl: async (input, init) => {
        seenUrl = String(input);
        const headers = new Headers(init?.headers);
        seenContentType = headers.get('Content-Type');
        seenBodyIsFormData = init?.body instanceof FormData;
        return new Response(JSON.stringify({ id: 'doc-1' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      },
      tokenStorage: {
        getAccessToken: async () => 'tok',
        getRefreshToken: async () => 'ref',
        setTokens: async () => {},
        clearTokens: async () => {},
      },
    });

    const fd = new FormData();
    fd.append('organization_id', 'org-1');
    fd.append('entity_type', 'lot');
    fd.append('entity_id', 'lot-1');
    fd.append('doc_type', 'quality_photo');
    await client.uploadDocument(fd);

    assert.equal(seenUrl, 'https://api.example.com/api/v1/documents/upload');
    assert.equal(seenContentType, null);
    assert.equal(seenBodyIsFormData, true);
    assert.equal(
      client.downloadDocumentUrl('doc/1'),
      'https://api.example.com/api/v1/documents/doc%2F1/download'
    );
  });

  it('calls org invites, TOTP MFA, saved searches, and integration status routes', async () => {
    const calls: string[] = [];
    const client = new FarmerToWorldClient({
      baseUrl: 'https://api.example.com',
      isDev: false,
      fetchImpl: async (input, init) => {
        calls.push(`${init?.method ?? 'GET'} ${new URL(String(input)).pathname}`);
        return new Response(JSON.stringify({ status: 'ok', mfa_enabled: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    });

    await client.createOrgInvite('org-1', { email: 'm@example.com', role: 'farmer' });
    await client.listMyOrgInvites();
    await client.acceptOrgInvite({ token: 'invite-token-1234567890' });
    await client.mfaSetup();
    await client.mfaVerify({ code: '123456' });
    await client.mfaDisable({ code: '123456' });
    await client.listSavedSearches();
    await client.createSavedSearch({ name: 'UAE Banana', query: 'banana', destination_country: 'AE' });
    await client.deleteSavedSearch('srch-1');
    await client.getIntegrationStatus();

    assert.deepEqual(calls, [
      'POST /api/v1/organizations/org-1/invites',
      'GET /api/v1/organizations/invites/mine',
      'POST /api/v1/organizations/invites/accept',
      'POST /api/v1/auth/mfa/setup',
      'POST /api/v1/auth/mfa/verify',
      'POST /api/v1/auth/mfa/disable',
      'GET /api/v1/saved-searches',
      'POST /api/v1/saved-searches',
      'DELETE /api/v1/saved-searches/srch-1',
      'GET /api/v1/integration-status',
    ]);
  });
});
