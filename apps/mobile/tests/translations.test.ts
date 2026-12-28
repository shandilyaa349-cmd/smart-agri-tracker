import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isRtlLocale, LOCALE_OPTIONS, translate, type TranslationKey } from '../src/i18n/translations';

const ALL_KEYS: TranslationKey[] = [
  'tab_home',
  'tab_crop',
  'tab_buyers',
  'tab_discover',
  'tab_requests',
  'tab_quotes',
  'tab_members',
  'tab_lots',
  'tab_orders',
  'tab_messages',
  'tab_ledger',
  'tab_profile',
  'btn_sign_in',
  'btn_create_account',
  'btn_forgot_password',
  'btn_trade_tools',
  'btn_notifications_disputes',
  'lbl_language',
  'lbl_partial_i18n_note',
  'lbl_no_escrow',
  'lbl_no_paid_ai',
];

describe('i18n translations', () => {
  it('supports EN, HI, MR, and AR with non-empty strings for all core keys', () => {
    assert.deepEqual(
      LOCALE_OPTIONS.map((o) => o.value),
      ['en', 'hi', 'mr', 'ar']
    );
    for (const opt of LOCALE_OPTIONS) {
      for (const key of ALL_KEYS) {
        const val = translate(opt.value, key);
        assert.ok(val && val.trim().length > 0, `Missing ${opt.value}.${key}`);
      }
    }
  });

  it('flags Arabic as RTL and others as LTR', () => {
    assert.equal(isRtlLocale('ar'), true);
    assert.equal(isRtlLocale('en'), false);
    assert.equal(isRtlLocale('hi'), false);
    assert.equal(isRtlLocale('mr'), false);
  });
});
