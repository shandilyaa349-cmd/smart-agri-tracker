import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FarmerToWorldClient } from '../src';

interface RecordedCall {
  method: string;
  url: string;
  auth: string | null;
  body: unknown;
}

function createSpyClient() {
  const calls: RecordedCall[] = [];
  const mockFetch: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({
      method: init?.method ?? 'GET',
      url: String(input),
      auth: headers.get('Authorization'),
      body,
    });
    return new Response(
      JSON.stringify({
        ok: true,
        provider: 'deterministic-local',
        ai_used: false,
        paid_api_required: false,
        human_review_required: true,
        auto_action_taken: false,
        prompt_injection_warnings: [],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const client = new FarmerToWorldClient({
    baseUrl: 'https://api.example.com',
    isDev: false,
    fetchImpl: mockFetch,
    tokenStorage: {
      getAccessToken: async () => 'test-bearer',
      getRefreshToken: async () => 'test-refresh',
      setTokens: async () => {},
      clearTokens: async () => {},
    },
  });

  return { client, calls };
}

describe('Phase 2 API Client Methods', () => {
  it('calls auth recovery endpoints with correct auth flags', async () => {
    const { client, calls } = createSpyClient();
    await client.forgotPassword({ email: 'user@example.com' });
    await client.resetPassword({ token: 'tok-1', new_password: 'newpassword123' });
    await client.verifyEmail(); // issue mode -> requires Bearer
    await client.verifyEmail({ token: 'verify-tok' }); // confirm mode -> public

    assert.equal(calls[0].url, 'https://api.example.com/api/v1/auth/forgot-password');
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].auth, null);

    assert.equal(calls[1].url, 'https://api.example.com/api/v1/auth/reset');
    assert.equal(calls[1].auth, null);

    assert.equal(calls[2].url, 'https://api.example.com/api/v1/auth/verify-email');
    assert.equal(calls[2].auth, 'Bearer test-bearer');

    assert.equal(calls[3].url, 'https://api.example.com/api/v1/auth/verify-email');
    assert.equal(calls[3].auth, null);
  });

  it('calls public suppliers and sources directories without auth header', async () => {
    const { client, calls } = createSpyClient();
    await client.listSuppliers({ q: 'banana', country_code: 'IN', limit: 10 });
    await client.listSources({ category: 'export' });
    await client.createSource({
      code: 'APEDA',
      name: 'APEDA',
      url: 'https://apeda.gov.in',
      category: 'export',
      country_scope: 'IN',
      description: 'Official export authority',
    });

    assert.equal(
      calls[0].url,
      'https://api.example.com/api/v1/suppliers?q=banana&country_code=IN&limit=10'
    );
    assert.equal(calls[0].auth, null);
    assert.equal(calls[1].url, 'https://api.example.com/api/v1/sources?category=export');
    assert.equal(calls[1].auth, null);
    assert.equal(calls[2].url, 'https://api.example.com/api/v1/sources');
    assert.equal(calls[2].method, 'POST');
    assert.equal(calls[2].auth, 'Bearer test-bearer');
  });

  it('calls trade operations endpoints with exact REST routes and methods', async () => {
    const { client, calls } = createSpyClient();
    await client.listSamples();
    await client.createSample({
      buyer_organization_id: 'b1',
      seller_organization_id: 's1',
      quantity: '5',
      unit: 'kg',
    });
    await client.updateSample('smp-1', { status: 'dispatched' });
    await client.listVerifications({ entity_type: 'organization', entity_id: 'o1' });
    await client.createVerification({
      entity_type: 'organization',
      entity_id: 'o1',
      check_type: 'registration',
      source_name: 'Manual Check',
      scope: 'org',
      outcome: 'pending',
    });
    await client.listShipments({ order_id: 'ord-1' });
    await client.createShipment({ order_id: 'ord-1', milestone: 'packed' });
    await client.listDisputes({ order_id: 'ord-1' });
    await client.createDispute({ order_id: 'ord-1', reason: 'quality', description: 'Carton damage' });
    await client.updateDispute('dsp-1', { status: 'under_review' });
    await client.listNotifications();
    await client.markNotificationRead('n-1');
    await client.listCollections({ organization_id: 'fpo-1' });
    await client.createCollection({
      organization_id: 'fpo-1',
      center_name: 'Jalgaon Hub',
      measured_weight: '500',
      unit: 'kg',
    });
    await client.listInspections({ lot_id: 'lot-1' });
    await client.createInspection({
      organization_id: 'fpo-1',
      inspector_name: 'Inspector A',
      grade_assigned: 'A',
      passed: true,
    });
    await client.listPartnerJobs({ job_type: 'freight' });
    await client.createPartnerJob({
      organization_id: 'fpo-1',
      job_type: 'packhouse',
      provider_name: 'Local Packhouse',
    });
    await client.listSettlements('ord-1');
    await client.createSettlement('ord-1', {
      recipient_organization_id: 'farmer-1',
      accepted_quantity: '5',
      unit: 'mt',
      agreed_rate: '300',
      disclosed_deductions: '20',
      currency_code: 'USD',
    });
    await client.listSavedSuppliers();
    await client.saveSupplier({ supplier_organization_id: 'sup-1' });
    await client.removeSavedSupplier('saved-1');

    const routes = calls.map((c) => `${c.method} ${new URL(c.url).pathname}`);
    assert.deepEqual(routes, [
      'GET /api/v1/samples',
      'POST /api/v1/samples',
      'PATCH /api/v1/samples/smp-1',
      'GET /api/v1/verifications',
      'POST /api/v1/verifications',
      'GET /api/v1/shipments',
      'POST /api/v1/shipments',
      'GET /api/v1/disputes',
      'POST /api/v1/disputes',
      'PATCH /api/v1/disputes/dsp-1',
      'GET /api/v1/notifications',
      'POST /api/v1/notifications/n-1/read',
      'GET /api/v1/collections',
      'POST /api/v1/collections',
      'GET /api/v1/inspections',
      'POST /api/v1/inspections',
      'GET /api/v1/partners/jobs',
      'POST /api/v1/partners/jobs',
      'GET /api/v1/orders/ord-1/settlements',
      'POST /api/v1/orders/ord-1/settlements',
      'GET /api/v1/saved-suppliers',
      'POST /api/v1/saved-suppliers',
      'DELETE /api/v1/saved-suppliers/saved-1',
    ]);
  });

  it('calls all 8 deterministic /api/v1/ai/* endpoints', async () => {
    const { client, calls } = createSpyClient();
    const r1 = await client.aiCropDraft({ text: '5 tonnes banana Jalgaon' });
    await client.aiRfqAssist({ text: 'Need 20 mt G9 banana UAE' });
    await client.aiMatchExplain({ rfq_id: 'rfq-1', listing_id: 'lst-1' });
    await client.aiResearch({ query: 'APEDA banana export' });
    await client.aiComplianceChecklist({
      crop_name: 'Banana',
      origin_country: 'IN',
      destination_country: 'AE',
    });
    await client.aiLandedCost({
      quantity: '20',
      unit: 'mt',
      fob_unit_price: '320',
      currency_code: 'USD',
      freight_total: '1200',
    });
    await client.aiMessageDraft({ purpose: 'quote_followup', crop_name: 'Banana' });
    await client.aiReport({ title: 'Pilot Summary', order_id: 'ord-1' });

    assert.equal(r1.provider, 'deterministic-local');
    assert.equal(r1.ai_used, false);
    assert.equal(r1.paid_api_required, false);
    assert.equal(r1.human_review_required, true);
    assert.equal(r1.auto_action_taken, false);

    assert.deepEqual(
      calls.map((c) => `${c.method} ${new URL(c.url).pathname}`),
      [
        'POST /api/v1/ai/crop-draft',
        'POST /api/v1/ai/rfq-assist',
        'POST /api/v1/ai/match-explain',
        'POST /api/v1/ai/research',
        'POST /api/v1/ai/compliance-checklist',
        'POST /api/v1/ai/landed-cost',
        'POST /api/v1/ai/message-draft',
        'POST /api/v1/ai/report',
      ]
    );
  });
});
