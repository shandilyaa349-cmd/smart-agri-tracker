import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FarmerToWorldClient,
  validateApiBaseUrl,
  validateLotForm,
  validateRfqForm,
  validateQuoteForm,
  validateAuthCredentials,
  isPositiveDecimalString,
  isValidIsoDate,
  ApiClientError,
} from '../src';

describe('validateApiBaseUrl', () => {
  it('allows valid HTTPS URLs in release mode', () => {
    const res = validateApiBaseUrl('https://api.example.com/', { isDev: false });
    assert.equal(res.ok, true);
    if (res.ok) assert.equal(res.baseUrl, 'https://api.example.com');
  });

  it('rejects empty URL in release mode', () => {
    const res = validateApiBaseUrl('', { isDev: false });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.code, 'MISSING_URL');
  });

  it('blocks localhost, 127.0.0.1, emulator 10.0.2.2, and private IPs in release mode', () => {
    for (const url of [
      'https://localhost:8000',
      'http://localhost:8000',
      'https://127.0.0.1:8000',
      'https://10.0.2.2:8000',
      'https://192.168.1.50:8000',
      'https://10.20.30.40:8000',
      'https://172.16.0.10:8000',
      'https://backend.local:8000',
    ]) {
      const res = validateApiBaseUrl(url, { isDev: false });
      assert.equal(res.ok, false, `Expected ${url} to be blocked in release`);
    }
  });

  it('blocks plain HTTP URLs in release mode', () => {
    const res = validateApiBaseUrl('http://api.example.com', { isDev: false });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.code, 'INSECURE_HTTP');
  });

  it('allows http localhost in dev mode', () => {
    const res = validateApiBaseUrl('http://10.0.2.2:8000', { isDev: true });
    assert.equal(res.ok, true);
  });
});

describe('domain validators', () => {
  it('validates positive decimals accurately', () => {
    assert.equal(isPositiveDecimalString('10.25'), true);
    assert.equal(isPositiveDecimalString('0.5'), true);
    assert.equal(isPositiveDecimalString('0'), false);
    assert.equal(isPositiveDecimalString('-5'), false);
    assert.equal(isPositiveDecimalString('abc'), false);
    assert.equal(isPositiveDecimalString('10.12345'), false);
  });

  it('validates ISO dates strictly', () => {
    assert.equal(isValidIsoDate('2026-12-27'), true);
    assert.equal(isValidIsoDate('2026-02-30'), false);
    assert.equal(isValidIsoDate('27-12-2026'), false);
  });

  it('validates lot form and rejects expiry before harvest', () => {
    const bad = validateLotForm({
      crop_name: 'Banana',
      quantity_total: '5',
      unit: 'mt',
      harvest_date: '2027-02-10',
      expiry_date: '2027-02-01',
      min_order_quantity: '10',
    });
    assert.equal(bad.valid, false);
    assert.ok(bad.errors.expiry_date);
    assert.ok(bad.errors.min_order_quantity);

    const good = validateLotForm({
      crop_name: 'G9 Cavendish Banana',
      quantity_total: '5.5',
      unit: 'mt',
      price_per_unit: '320',
      currency_code: 'USD',
      harvest_date: '2027-02-01',
      expiry_date: '2027-02-20',
    });
    assert.equal(good.valid, true);
  });

  it('validates RFQ, quote, and auth credentials', () => {
    assert.equal(
      validateRfqForm({
        title: 'Fresh Banana Export Requirement',
        crop_name: 'Banana',
        quantity_required: '20',
        unit: 'mt',
        currency_code: 'AED',
      }).valid,
      true
    );
    assert.equal(
      validateQuoteForm({ quantity: '5', unit: 'mt', unit_price: '310', currency_code: 'USD' }).valid,
      true
    );
    assert.equal(
      validateAuthCredentials({ email: 'bad', password: '123', requireName: true, full_name: 'A' }).valid,
      false
    );
  });
});

describe('FarmerToWorldClient', () => {
  it('refuses requests in release mode when baseUrl is missing or localhost', async () => {
    const client = new FarmerToWorldClient({ baseUrl: 'http://localhost:8000', isDev: false });
    assert.equal(client.isConfigured(), false);
    assert.ok(client.getConfigurationError());
    await assert.rejects(
      () => client.health(),
      (err: unknown) => err instanceof ApiClientError && err.isConfigError === true
    );
  });

  it('attaches bearer token and refreshes once on 401', async () => {
    let accessToken = 'expired-access';
    let refreshToken = 'valid-refresh';
    let expiredCalled = false;
    const calls: Array<{ url: string; auth: string | null }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      const auth = headers.get('Authorization');
      calls.push({ url, auth });

      if (url.endsWith('/api/v1/auth/refresh')) {
        return new Response(
          JSON.stringify({
            access_token: 'fresh-access',
            refresh_token: 'fresh-refresh',
            token_type: 'bearer',
            expires_in: 900,
            user: {
              id: 'u1',
              email: 'farmer@example.com',
              full_name: 'Test Farmer',
              phone: null,
              country_code: 'IN',
              is_active: true,
              roles: ['farmer'],
              organizations: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (auth === 'Bearer expired-access') {
        return new Response(JSON.stringify({ detail: 'Token expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          id: 'u1',
          email: 'farmer@example.com',
          full_name: 'Test Farmer',
          phone: null,
          country_code: 'IN',
          is_active: true,
          roles: ['farmer'],
          organizations: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const client = new FarmerToWorldClient({
      baseUrl: 'https://api.example.com',
      isDev: false,
      fetchImpl: mockFetch,
      tokenStorage: {
        getAccessToken: async () => accessToken,
        getRefreshToken: async () => refreshToken,
        setTokens: async (t) => {
          accessToken = t.access_token;
          refreshToken = t.refresh_token;
        },
        clearTokens: async () => {
          accessToken = '';
          refreshToken = '';
        },
      },
      onSessionExpired: () => {
        expiredCalled = true;
      },
    });

    const me = await client.getMe();
    assert.equal(me.id, 'u1');
    assert.equal(accessToken, 'fresh-access');
    assert.equal(refreshToken, 'fresh-refresh');
    assert.equal(expiredCalled, false);
    assert.equal(calls.length, 3);
  });

  it('detects offline network errors cleanly', async () => {
    const offlineFetch: typeof fetch = async () => {
      throw new TypeError('Network request failed');
    };
    const client = new FarmerToWorldClient({
      baseUrl: 'https://api.example.com',
      isDev: false,
      fetchImpl: offlineFetch,
    });
    await assert.rejects(
      () => client.listListings(),
      (err: unknown) => err instanceof ApiClientError && err.isOffline === true && err.code === 'OFFLINE'
    );
  });

  it('handles AbortController timeout cleanly', async () => {
    const slowFetch: typeof fetch = async (_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const e = new Error('The operation was aborted.');
          e.name = 'AbortError';
          reject(e);
        });
      });
    };
    const client = new FarmerToWorldClient({
      baseUrl: 'https://api.example.com',
      isDev: false,
      timeoutMs: 30,
      fetchImpl: slowFetch,
    });
    await assert.rejects(
      () => client.health(),
      (err: unknown) => err instanceof ApiClientError && err.code === 'TIMEOUT'
    );
  });

  it('parses FastAPI 422 validation errors into fieldErrors', async () => {
    const validationFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          detail: [{ loc: ['body', 'quantity_total'], msg: 'must be positive' }],
        }),
        { status: 422, headers: { 'Content-Type': 'application/json' } }
      );
    const client = new FarmerToWorldClient({
      baseUrl: 'https://api.example.com',
      isDev: false,
      fetchImpl: validationFetch,
    });
    await assert.rejects(
      () =>
        client.createLot({
          organization_id: 'org-1',
          crop_name: 'Banana',
          grade: 'A',
          quantity_total: '-1',
          unit: 'mt',
        }),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.code === 'VALIDATION_ERROR' &&
        err.fieldErrors.length === 1 &&
        err.fieldErrors[0].field === 'body.quantity_total'
    );
  });

  it('sends exact backend schema keys for createRfq, createPooledLot, createConversation, and validates destination_country', async () => {
    const badRfq = validateRfqForm({
      title: 'UAE Banana Order',
      crop_name: 'Banana',
      quantity_required: '20',
      unit: 'mt',
      destination_country: 'UAE',
    });
    assert.equal(badRfq.valid, false);
    assert.ok(badRfq.errors.destination_country);

    const bodies: Array<{ path: string; body: Record<string, unknown> }> = [];
    const spyFetch: typeof fetch = async (input, init) => {
      bodies.push({
        path: new URL(String(input)).pathname,
        body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
      });
      return new Response(JSON.stringify({ id: 'ok-1' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    const client = new FarmerToWorldClient({
      baseUrl: 'https://api.example.com',
      isDev: false,
      fetchImpl: spyFetch,
    });

    await client.createRfq({
      organization_id: 'buyer-org-1',
      title: 'UAE G9 Banana Demand',
      crop_name: 'G9 Cavendish Banana',
      category_slug: 'fresh-fruits',
      grade_required: 'Export Grade A',
      quantity_required: '20',
      unit: 'mt',
      destination_country: 'AE',
      description: 'Monthly supply',
    });
    await client.createPooledLot({
      organization_id: 'fpo-org-1',
      title: 'Pooled Banana Lot',
      crop_name: 'G9 Cavendish Banana',
      category_slug: 'fresh-fruits',
      grade: 'Export Grade A',
      unit: 'mt',
    });
    await client.createConversation({
      participant_org_id: 'seller-org-1',
      subject: 'Listing inquiry',
      initial_message: 'Interested in 5 MT',
    });

    assert.equal(bodies[0].body.organization_id, 'buyer-org-1');
    assert.equal(bodies[0].body.grade_required, 'Export Grade A');
    assert.equal(bodies[0].body.destination_country, 'AE');
    assert.equal(bodies[0].body.description, 'Monthly supply');
    assert.equal(bodies[0].body.buyer_organization_id, undefined);
    assert.equal(bodies[1].body.organization_id, 'fpo-org-1');
    assert.equal(bodies[1].body.fpo_organization_id, undefined);
    assert.equal(bodies[2].body.participant_org_id, 'seller-org-1');
    assert.equal(bodies[2].body.participant_user_ids, undefined);
  });
});
