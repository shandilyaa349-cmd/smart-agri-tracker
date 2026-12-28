/**
 * Pure domain validators used across mobile forms and offline draft queues.
 */

import type { LotUnit } from './types';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POSITIVE_DECIMAL_RE = /^(?:0|[1-9]\d*)(?:\.\d{1,4})?$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY_RE = /^[A-Z]{3}$/;
const VALID_UNITS: readonly LotUnit[] = ['kg', 'mt', 'crate', 'box'];

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function isPositiveDecimalString(value: string): boolean {
  const trimmed = value.trim();
  if (!POSITIVE_DECIMAL_RE.test(trimmed)) return false;
  const num = Number(trimmed);
  return Number.isFinite(num) && num > 0;
}

export function isNonNegativeDecimalString(value: string): boolean {
  const trimmed = value.trim();
  if (!POSITIVE_DECIMAL_RE.test(trimmed)) return false;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0;
}

export function isValidIsoDate(value: string): boolean {
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidCurrencyCode(code: string): boolean {
  return CURRENCY_RE.test(code.trim().toUpperCase());
}

export function validateLotForm(input: {
  crop_name: string;
  quantity_total: string;
  unit: string;
  price_per_unit?: string;
  currency_code?: string;
  harvest_date?: string;
  expiry_date?: string;
  min_order_quantity?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.crop_name || input.crop_name.trim().length < 2) {
    errors.crop_name = 'Enter a crop name (at least 2 characters).';
  }
  if (!input.quantity_total || !isPositiveDecimalString(input.quantity_total)) {
    errors.quantity_total = 'Enter a valid quantity greater than 0 (up to 4 decimal places).';
  }
  if (!VALID_UNITS.includes(input.unit as LotUnit)) {
    errors.unit = 'Select a valid unit: kg, mt, crate, or box.';
  }
  if (input.price_per_unit && input.price_per_unit.trim() !== '') {
    if (!isPositiveDecimalString(input.price_per_unit)) {
      errors.price_per_unit = 'Enter a valid price greater than 0.';
    }
  }
  if (input.currency_code && input.currency_code.trim() !== '') {
    if (!isValidCurrencyCode(input.currency_code)) {
      errors.currency_code = 'Use a 3-letter currency code such as INR, USD, or AED.';
    }
  }
  if (input.harvest_date && input.harvest_date.trim() !== '' && !isValidIsoDate(input.harvest_date)) {
    errors.harvest_date = 'Use YYYY-MM-DD date format for harvest date.';
  }
  if (input.expiry_date && input.expiry_date.trim() !== '' && !isValidIsoDate(input.expiry_date)) {
    errors.expiry_date = 'Use YYYY-MM-DD date format for expiry date.';
  }
  if (
    input.harvest_date &&
    input.expiry_date &&
    isValidIsoDate(input.harvest_date) &&
    isValidIsoDate(input.expiry_date) &&
    input.expiry_date.trim() < input.harvest_date.trim()
  ) {
    errors.expiry_date = 'Expiry date cannot be earlier than harvest date.';
  }
  if (input.min_order_quantity && input.min_order_quantity.trim() !== '') {
    if (!isPositiveDecimalString(input.min_order_quantity)) {
      errors.min_order_quantity = 'Minimum order quantity must be greater than 0.';
    } else if (
      isPositiveDecimalString(input.quantity_total) &&
      Number(input.min_order_quantity) > Number(input.quantity_total)
    ) {
      errors.min_order_quantity = 'Minimum order cannot exceed total lot quantity.';
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateRfqForm(input: {
  title: string;
  crop_name: string;
  quantity_required: string;
  unit: string;
  target_price_per_unit?: string;
  currency_code?: string;
  destination_country?: string;
  delivery_window_start?: string;
  delivery_window_end?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.title || input.title.trim().length < 3) {
    errors.title = 'Enter a short requirement title (at least 3 characters).';
  }
  if (!input.crop_name || input.crop_name.trim().length < 2) {
    errors.crop_name = 'Enter a crop name.';
  }
  if (!input.quantity_required || !isPositiveDecimalString(input.quantity_required)) {
    errors.quantity_required = 'Enter a valid required quantity greater than 0.';
  }
  if (!VALID_UNITS.includes(input.unit as LotUnit)) {
    errors.unit = 'Select a valid unit: kg, mt, crate, or box.';
  }
  if (input.target_price_per_unit && input.target_price_per_unit.trim() !== '') {
    if (!isPositiveDecimalString(input.target_price_per_unit)) {
      errors.target_price_per_unit = 'Enter a valid target price greater than 0.';
    }
  }
  if (input.currency_code && input.currency_code.trim() !== '' && !isValidCurrencyCode(input.currency_code)) {
    errors.currency_code = 'Use a 3-letter currency code such as USD, AED, or INR.';
  }
  if (input.destination_country !== undefined && !/^[A-Za-z]{2}$/.test(input.destination_country.trim())) {
    errors.destination_country = 'Enter a 2-letter ISO country code such as AE or IN.';
  }
  if (input.delivery_window_start && input.delivery_window_start.trim() !== '' && !isValidIsoDate(input.delivery_window_start)) {
    errors.delivery_window_start = 'Use YYYY-MM-DD format.';
  }
  if (input.delivery_window_end && input.delivery_window_end.trim() !== '' && !isValidIsoDate(input.delivery_window_end)) {
    errors.delivery_window_end = 'Use YYYY-MM-DD format.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateQuoteForm(input: {
  quantity: string;
  unit: string;
  unit_price: string;
  currency_code: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!isPositiveDecimalString(input.quantity)) {
    errors.quantity = 'Enter a valid quantity greater than 0.';
  }
  if (!VALID_UNITS.includes(input.unit as LotUnit)) {
    errors.unit = 'Select a valid unit.';
  }
  if (!isPositiveDecimalString(input.unit_price)) {
    errors.unit_price = 'Enter a valid unit price greater than 0.';
  }
  if (!isValidCurrencyCode(input.currency_code)) {
    errors.currency_code = 'Use a 3-letter currency code (INR, USD, AED).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateAuthCredentials(input: {
  email: string;
  password: string;
  full_name?: string;
  requireName?: boolean;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!input.password || input.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }
  if (input.requireName && (!input.full_name || input.full_name.trim().length < 2)) {
    errors.full_name = 'Enter your full name (at least 2 characters).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
