import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveMobileConfig } from '../src/config/urlGuard';

describe('resolveMobileConfig release safety', () => {
  it('blocks empty API URL in release builds', () => {
    const cfg = resolveMobileConfig({ rawApiBaseUrl: '', isDev: false });
    assert.equal(cfg.apiValidation.ok, false);
    assert.equal(cfg.webBaseUrl, '');
  });

  it('blocks localhost and private LAN URLs in release builds', () => {
    assert.equal(
      resolveMobileConfig({ rawApiBaseUrl: 'http://localhost:8000', isDev: false }).apiValidation.ok,
      false
    );
    assert.equal(
      resolveMobileConfig({ rawApiBaseUrl: 'https://192.168.0.12:8000', isDev: false }).apiValidation.ok,
      false
    );
  });

  it('accepts HTTPS URL in release builds and normalizes trailing slash', () => {
    const cfg = resolveMobileConfig({
      rawApiBaseUrl: 'https://api.farmertoworld.example/',
      rawWebBaseUrl: 'https://farmertoworld.example/',
      isDev: false,
    });
    assert.equal(cfg.apiValidation.ok, true);
    if (cfg.apiValidation.ok) {
      assert.equal(cfg.apiValidation.baseUrl, 'https://api.farmertoworld.example');
    }
    assert.equal(cfg.webBaseUrl, 'https://farmertoworld.example');
  });
});
