/**
 * TypeScript types matching the FastAPI backend (/api/v1/) Pydantic schemas
 * including Stage 1 core marketplace and Stage 2/3 trade, ops & intelligence routes.
 */

export type UserRole = 'farmer' | 'buyer' | 'fpo_manager' | 'exporter' | 'moderator' | 'admin';
export type PublicRole = 'farmer' | 'buyer' | 'fpo_manager' | 'exporter';
export type UnitType = 'kg' | 'mt' | 'crate' | 'box';
export type OrgType = 'farm' | 'fpo' | 'buyer' | 'exporter';

export interface OrgSummary {
  id: string;
  name: string;
  org_type: string;
  role: string;
  country_code: string;
  state_region: string | null;
  verification_status: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  country_code: string;
  is_active: boolean;
  is_synthetic?: boolean;
  email_verified?: boolean;
  email_verified_at?: string | null;
  mfa_enabled?: boolean;
  roles: string[];
  organizations: OrgSummary[];
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

export interface ForgotPasswordResponse {
  status: string;
  adapter: string;
  message: string;
  dev_token?: string | null;
}

export interface StatusResponse {
  status: string;
  anonymized_user_id?: string;
}

export interface Organization {
  id: string;
  name: string;
  org_type: string;
  country_code: string;
  state_region: string | null;
  district: string | null;
  description: string | null;
  verification_status: string;
  is_synthetic?: boolean;
  created_at: string;
}

export interface OrganizationMember {
  id: string;
  user_id: string;
  organization_id: string;
  full_name: string;
  email: string;
  role: string;
  created_at: string;
}

export interface SupplierDirectoryItem {
  id: string;
  name: string;
  org_type: string;
  country_code: string;
  state_region: string | null;
  verification_status: string;
  listing_count: number;
  is_synthetic?: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface CropCategory {
  id: string;
  slug: string;
  name: string;
  hs_code: string | null;
  description: string | null;
}

export interface Listing {
  id: string;
  seller_organization_id: string;
  seller_name: string | null;
  lot_id: string | null;
  pooled_lot_id: string | null;
  title: string;
  crop_name: string;
  variety: string | null;
  category_slug: string;
  grade: string;
  available_quantity: string;
  min_order_quantity: string | null;
  unit: string;
  price_per_unit: string | null;
  currency_code: string;
  origin_country: string;
  origin_region: string | null;
  packaging: string | null;
  description: string | null;
  status: string;
  moderation_status: string;
  moderation_notes: string | null;
  is_synthetic?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Farm {
  id: string;
  organization_id: string;
  name: string;
  country_code: string;
  state_region: string | null;
  district: string | null;
  area_hectares: string | null;
  primary_crops: string | null;
  is_synthetic?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CropLot {
  id: string;
  organization_id: string;
  farm_id: string | null;
  crop_name: string;
  variety: string | null;
  category_slug: string;
  grade: string;
  quantity_total: string;
  quantity_available: string;
  quantity_reserved: string;
  unit: string;
  price_per_unit: string | null;
  currency_code: string;
  harvest_date: string | null;
  expiry_date: string | null;
  origin_country: string;
  origin_region: string | null;
  packaging: string | null;
  min_order_quantity: string | null;
  description: string | null;
  status: string;
  moderation_status?: string;
  client_draft_id?: string | null;
  is_synthetic?: boolean;
  created_at: string;
  updated_at: string;
}

export interface LotLedgerEntry {
  id: string;
  lot_id: string;
  entry_type: string;
  quantity_delta: string;
  balance_after?: string;
  reference_type?: string | null;
  reference_id?: string | null;
  note?: string | null;
  created_at: string;
}

export interface PoolContribution {
  id: string;
  pooled_lot_id: string;
  lot_id: string;
  contributor_organization_id: string;
  quantity: string;
  unit: string;
  consent_given: boolean;
  consent_recorded_at: string;
  agreed_farmer_rate: string | null;
  currency_code: string;
  status: string;
  created_at: string;
}

export interface PooledLot {
  id: string;
  organization_id: string;
  title: string;
  crop_name: string;
  variety: string | null;
  category_slug: string;
  grade: string;
  unit: string;
  target_quantity: string | null;
  total_quantity: string;
  target_price_per_unit: string | null;
  currency_code: string;
  origin_country: string;
  origin_region: string | null;
  harvest_window_start: string | null;
  harvest_window_end: string | null;
  description: string | null;
  status: string;
  moderation_status: string;
  contribution_count: number;
  contributions: PoolContribution[] | null;
  is_synthetic?: boolean;
  created_at: string;
  updated_at: string;
}

export interface RFQ {
  id: string;
  buyer_organization_id: string;
  buyer_name: string | null;
  title: string;
  crop_name: string;
  category_slug: string;
  variety: string | null;
  grade_required: string;
  quantity_required: string;
  unit: string;
  target_price_per_unit: string | null;
  currency_code: string;
  origin_country_preference: string | null;
  destination_country: string;
  delivery_window_start: string | null;
  delivery_window_end: string | null;
  packaging_notes: string | null;
  description: string | null;
  status: string;
  moderation_status: string;
  moderation_notes: string | null;
  is_synthetic?: boolean;
  created_at: string;
  updated_at: string;
}

export interface RfqMatchCandidate {
  listing_id: string;
  lot_id: string | null;
  pooled_lot_id: string | null;
  seller_organization_id: string;
  seller_name: string;
  title: string;
  crop_name: string;
  variety: string | null;
  grade: string;
  available_quantity: string;
  unit: string;
  price_per_unit: string | null;
  currency_code: string;
  origin_country: string;
  score: number;
  reasons: string[];
  missing_info: string[];
  limitations: string[];
}

export interface LotMatchCandidate {
  rfq_id: string;
  buyer_organization_id: string;
  buyer_name: string;
  title: string;
  crop_name: string;
  variety: string | null;
  grade_required: string;
  quantity_required: string;
  unit: string;
  target_price_per_unit: string | null;
  currency_code: string;
  destination_country: string;
  score: number;
  reasons: string[];
  missing_info: string[];
  limitations: string[];
}

export interface MatchResponse<T> {
  rfq_id?: string;
  lot_id?: string;
  engine: string;
  ai_used: boolean;
  matches: T[];
}

export interface Quote {
  id: string;
  rfq_id: string;
  buyer_organization_id: string;
  seller_organization_id: string;
  lot_id: string | null;
  pooled_lot_id: string | null;
  current_version: number;
  quantity: string;
  unit: string;
  unit_price: string;
  total_amount: string;
  currency_code: string;
  incoterm: string | null;
  valid_until: string | null;
  notes: string | null;
  status: string;
  accepted_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface OrderStatusEvent {
  id: string;
  order_id: string;
  actor_user_id: string;
  from_status: string | null;
  to_status: string;
  source: string;
  note: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  quote_id: string;
  rfq_id: string;
  buyer_organization_id: string;
  seller_organization_id: string;
  lot_id: string | null;
  pooled_lot_id: string | null;
  crop_name: string;
  quantity: string;
  unit: string;
  unit_price: string;
  total_amount: string;
  currency_code: string;
  incoterm: string | null;
  status: string;
  is_escrow: boolean;
  payment_record_status: string;
  payment_custody_notice: string;
  notes: string | null;
  events: OrderStatusEvent[] | null;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  subject: string | null;
  listing_id: string | null;
  rfq_id: string | null;
  participant_user_ids: string[];
  last_message_preview: string | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_user_id: string;
  body: string;
  created_at: string;
}

export interface DocumentRecord {
  id: string;
  organization_id: string;
  entity_type: string;
  entity_id: string;
  doc_type: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  storage_key: string | null;
  sha256: string | null;
  notes: string | null;
  verification_status: string;
  created_at: string;
}

export interface UgcReport {
  id: string;
  reporter_user_id: string;
  target_type: string;
  target_id: string;
  reason: string;
  details: string | null;
  status: string;
  resolution_notes: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface UserBlock {
  id: string;
  blocker_user_id: string;
  blocked_user_id: string;
  reason: string | null;
  created_at: string;
}

export interface AdminOverview {
  pending_listings: number;
  pending_rfqs: number;
  open_reports: number;
  total_users: number;
  total_organizations: number;
  total_orders: number;
}

export interface AuditLog {
  id: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string | null;
  created_at: string;
}

// Stage 2 / 3 types
export interface SampleRequest {
  id: string;
  rfq_id?: string | null;
  listing_id?: string | null;
  buyer_organization_id: string;
  seller_organization_id: string;
  quantity: string;
  unit: string;
  status: string;
  notes?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface VerificationRecord {
  id: string;
  entity_type: string;
  entity_id: string;
  check_type: string;
  source_name: string;
  source_url?: string | null;
  scope: string;
  outcome: string;
  is_official_government_endorsement?: boolean;
  checked_at?: string | null;
  expires_at?: string | null;
  notes?: string | null;
  created_at?: string;
}

export interface ShipmentMilestone {
  id: string;
  order_id: string;
  milestone: string;
  location?: string | null;
  event_time?: string | null;
  carrier_note?: string | null;
  is_verified_live?: boolean;
  source?: string;
  created_at: string;
}

export interface DisputeRecord {
  id: string;
  order_id: string;
  reason: string;
  description: string;
  status: string;
  resolution_notes?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  category?: string;
  is_read: boolean;
  entity_type?: string | null;
  entity_id?: string | null;
  created_at: string;
}

export interface OfficialSource {
  id: string;
  code: string;
  name: string;
  url: string;
  category: string;
  country_scope: string;
  description: string;
  last_reviewed_at?: string | null;
  created_at?: string;
}

export interface CollectionRecord {
  id: string;
  organization_id: string;
  lot_id?: string | null;
  pooled_lot_id?: string | null;
  center_name: string;
  measured_weight: string;
  unit: string;
  moisture_pct?: string | null;
  crate_count?: number | null;
  collected_at?: string | null;
  notes?: string | null;
  created_at?: string;
}

export interface InspectionRecord {
  id: string;
  organization_id: string;
  lot_id?: string | null;
  pooled_lot_id?: string | null;
  collection_id?: string | null;
  inspector_name: string;
  grade_assigned: string;
  passed: boolean;
  defect_notes?: string | null;
  inspected_at?: string | null;
  created_at?: string;
}

export interface PartnerJob {
  id: string;
  organization_id: string;
  order_id?: string | null;
  job_type: 'freight' | 'warehouse' | 'lab_inspection' | 'packhouse' | string;
  provider_name: string;
  status: string;
  scheduled_date?: string | null;
  notes?: string | null;
  created_at?: string;
}

export interface SettlementRecord {
  id: string;
  order_id: string;
  recipient_organization_id: string;
  accepted_quantity: string;
  unit: string;
  agreed_rate: string;
  gross_amount?: string;
  disclosed_deductions?: string;
  net_amount: string;
  currency_code: string;
  payment_status?: string;
  is_escrow?: boolean;
  notes?: string | null;
  created_at?: string;
}

export interface SavedSupplier {
  id: string;
  supplier_organization_id: string;
  supplier_name?: string | null;
  notes?: string | null;
  created_at?: string;
}

export interface DeterministicAiResponse {
  provider: string;
  ai_used: boolean;
  paid_api_required: boolean;
  human_review_required: boolean;
  auto_action_taken: boolean;
  prompt_injection_warnings: string[];
  [key: string]: unknown;
}

// Stage 3 interfaces
export interface OrgInvite {
  id: string;
  organization_id: string;
  organization_name?: string | null;
  email: string;
  role: string;
  status: string;
  expires_at?: string | null;
  created_at?: string;
}

export interface MfaSetupResponse {
  secret?: string;
  otpauth_url?: string;
  otpauth_uri?: string;
  mfa_enabled?: boolean;
  message?: string;
}

export interface SavedSearch {
  id: string;
  name?: string | null;
  query?: string | null;
  category_slug?: string | null;
  origin_country?: string | null;
  destination_country?: string | null;
  target_type?: string | null;
  created_at?: string;
}

export interface IntegrationStatusResponse {
  email?: string | { mode?: string; backend?: string; configured?: boolean; status?: string };
  storage?: string | { mode?: string; backend?: string; configured?: boolean; status?: string };
  rate_limit?: string | { mode?: string; backend?: string; configured?: boolean; status?: string };
  ai?: string | { mode?: string; provider?: string; paid_api_required?: boolean; status?: string };
  payments?: string | { mode?: string; is_escrow?: boolean; status?: string };
  [key: string]: unknown;
}
