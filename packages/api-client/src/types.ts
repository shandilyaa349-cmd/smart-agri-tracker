/**
 * Shared TypeScript types aligned with backend /api/v1/ contract.
 * All decimal quantities/prices are serialized as precision-safe strings.
 * All timestamps are ISO-8601 UTC strings.
 */

export type UserRole = 'farmer' | 'buyer' | 'fpo_manager' | 'exporter' | 'moderator' | 'admin';
export type RegistrableRole = 'farmer' | 'buyer' | 'fpo_manager' | 'exporter';

export type LotUnit = 'kg' | 'mt' | 'crate' | 'box';
export type LotStatus =
  | 'draft'
  | 'review'
  | 'published'
  | 'reserved'
  | 'allocated'
  | 'shipped'
  | 'fulfilled'
  | 'expired'
  | 'cancelled';

export type ModerationStatus = 'pending' | 'approved' | 'rejected' | 'flagged';
export type RfqStatus = 'draft' | 'open' | 'published' | 'fulfilled' | 'expired' | 'cancelled' | 'closed';
export type QuoteStatus = 'draft' | 'submitted' | 'revised' | 'accepted' | 'rejected' | 'expired';
export type OrderStatus =
  | 'confirmed'
  | 'documents_pending'
  | 'ready_for_shipment'
  | 'dispatched'
  | 'delivered'
  | 'reconciled'
  | 'dispute'
  | 'cancelled';

export type ReportTargetType = 'listing' | 'rfq' | 'message' | 'user' | 'organization';
export type ReportReason =
  | 'spam'
  | 'fraud'
  | 'inappropriate'
  | 'misleading_claim'
  | 'harassment'
  | 'other';

export interface OrganizationMembership {
  id: string;
  name: string;
  org_type: string;
  role: UserRole;
  country_code: string | null;
  state_region: string | null;
  verification_status: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  country_code: string | null;
  is_active: boolean;
  is_synthetic?: boolean;
  email_verified?: boolean;
  email_verified_at?: string | null;
  mfa_enabled?: boolean;
  roles: UserRole[];
  organizations: OrganizationMembership[];
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: UserProfile;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  role: RegistrableRole;
  organization_name?: string;
  country_code?: string;
  phone?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface DeleteAccountRequest {
  confirm: 'DELETE';
  password?: string;
}

export interface DeleteAccountResponse {
  status: 'deleted';
  anonymized_user_id: string;
}

export interface UpdateProfileRequest {
  full_name?: string;
  phone?: string;
  country_code?: string;
}

export interface HealthResponse {
  status: string;
  app_env?: string;
  [key: string]: unknown;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface Organization {
  id: string;
  name: string;
  org_type: string;
  country_code: string | null;
  state_region: string | null;
  verification_status: string;
  created_at?: string;
}

export interface OrganizationMember {
  id?: string;
  user_id: string;
  email?: string;
  full_name?: string;
  role: UserRole;
  created_at?: string;
}

export interface CreateOrganizationRequest {
  name: string;
  org_type: string;
  country_code?: string;
  state_region?: string;
}

export interface InviteMemberRequest {
  email: string;
  role: UserRole;
}

export interface CropCategory {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
}

export interface CropVariety {
  id: string;
  category_id: string;
  name: string;
}

export interface Farm {
  id: string;
  organization_id: string;
  name: string;
  country_code: string | null;
  state_region: string | null;
  district: string | null;
  area_hectares: string | null;
  created_at?: string;
}

export interface CreateFarmRequest {
  organization_id?: string;
  name: string;
  country_code?: string;
  state_region?: string;
  district?: string;
  area_hectares?: string;
}

export interface CropLot {
  id: string;
  organization_id: string;
  farm_id: string | null;
  crop_name: string;
  variety: string | null;
  category_slug: string | null;
  grade: string | null;
  quantity_total: string;
  quantity_available: string;
  quantity_reserved: string;
  unit: LotUnit;
  price_per_unit: string | null;
  currency_code: string;
  harvest_date: string | null;
  expiry_date: string | null;
  origin_country: string | null;
  origin_region: string | null;
  packaging: string | null;
  min_order_quantity: string | null;
  status: LotStatus;
  moderation_status: ModerationStatus | string;
  is_synthetic?: boolean;
  client_draft_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateLotRequest {
  organization_id: string;
  farm_id?: string | null;
  crop_name: string;
  variety?: string;
  category_slug?: string;
  grade: string;
  quantity_total: string;
  unit: LotUnit;
  price_per_unit?: string;
  currency_code?: string;
  harvest_date?: string;
  expiry_date?: string;
  origin_country?: string;
  origin_region?: string;
  packaging?: string;
  min_order_quantity?: string;
  description?: string;
  client_draft_id?: string;
}

export interface UpdateLotRequest {
  variety?: string;
  grade?: string;
  quantity_adjustment?: string;
  adjustment_note?: string;
  price_per_unit?: string;
  currency_code?: string;
  harvest_date?: string;
  expiry_date?: string;
  packaging?: string;
  min_order_quantity?: string;
  description?: string;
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

export interface PooledLotContribution {
  id: string;
  pooled_lot_id?: string;
  lot_id: string;
  quantity: string;
  consent_given: boolean;
  agreed_farmer_rate: string | null;
  currency_code: string | null;
  contributor_organization_id?: string;
  farmer_organization_id?: string;
  created_at?: string;
}

export interface PooledLot {
  id: string;
  organization_id: string;
  fpo_organization_id?: string;
  title: string;
  crop_name: string;
  variety?: string | null;
  category_slug?: string;
  grade?: string | null;
  unit: LotUnit;
  target_quantity?: string | null;
  total_quantity: string;
  allocated_quantity?: string;
  currency_code?: string;
  target_price_per_unit?: string | null;
  status: string;
  contribution_count?: number;
  contributions?: PooledLotContribution[];
  created_at: string;
  updated_at?: string;
}

export interface CreatePooledLotRequest {
  organization_id: string;
  title: string;
  crop_name: string;
  variety?: string;
  category_slug?: string;
  grade: string;
  unit: LotUnit;
  target_quantity?: string;
  target_price_per_unit?: string;
  currency_code?: string;
  origin_country?: string;
  origin_region?: string;
  harvest_window_start?: string;
  harvest_window_end?: string;
  description?: string;
}

export interface AddContributionRequest {
  lot_id: string;
  quantity: string;
  consent_given: true;
  agreed_farmer_rate?: string;
  currency_code?: string;
}

export interface PublicListing {
  id: string;
  lot_id?: string;
  seller_organization_id?: string;
  organization_id?: string;
  seller_name?: string;
  seller_user_id?: string;
  title: string;
  crop_name: string;
  variety: string | null;
  category_slug: string | null;
  grade: string | null;
  available_quantity?: string;
  quantity_available?: string;
  unit: LotUnit;
  price_per_unit: string | null;
  currency_code: string;
  origin_country: string | null;
  origin_region: string | null;
  harvest_date?: string | null;
  expiry_date?: string | null;
  packaging: string | null;
  min_order_quantity: string | null;
  description?: string | null;
  moderation_status: string;
  verification_status?: string;
  is_synthetic?: boolean;
  created_at: string;
}

export interface CreateListingRequest {
  seller_organization_id: string;
  lot_id?: string;
  pooled_lot_id?: string;
  title: string;
  crop_name: string;
  variety?: string;
  category_slug?: string;
  grade: string;
  available_quantity: string;
  min_order_quantity?: string;
  unit: LotUnit;
  price_per_unit?: string;
  currency_code?: string;
  origin_country?: string;
  origin_region?: string;
  packaging?: string;
  description?: string;
}

export interface RfqItem {
  id: string;
  buyer_organization_id: string;
  buyer_name?: string | null;
  buyer_user_id?: string;
  title: string;
  crop_name: string;
  category_slug: string | null;
  variety?: string | null;
  grade_required?: string | null;
  grade?: string | null;
  quantity_required: string;
  unit: LotUnit;
  target_price_per_unit: string | null;
  currency_code: string;
  origin_country_preference?: string | null;
  destination_country: string | null;
  delivery_window_start: string | null;
  delivery_window_end: string | null;
  packaging_notes?: string | null;
  description?: string | null;
  notes?: string | null;
  status: RfqStatus | string;
  moderation_status?: string;
  is_synthetic?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface CreateRfqRequest {
  organization_id: string;
  title?: string;
  crop_name: string;
  category_slug?: string;
  variety?: string;
  grade_required?: string;
  quantity_required: string;
  unit: LotUnit;
  target_price_per_unit?: string;
  currency_code?: string;
  origin_country_preference?: string;
  destination_country: string;
  delivery_window_start?: string;
  delivery_window_end?: string;
  packaging_notes?: string;
  description?: string;
}

export interface MatchCandidate {
  id?: string;
  lot_id?: string;
  rfq_id?: string;
  title?: string;
  crop_name?: string;
  grade?: string | null;
  quantity?: string;
  unit?: string;
  score: number;
  reasons: string[];
  missing_info: string[];
  limitations: string[];
}

export interface MatchResponse {
  engine: string;
  ai_used: false;
  matches: MatchCandidate[];
}

export interface Quote {
  id: string;
  rfq_id: string;
  buyer_organization_id?: string;
  seller_organization_id: string;
  lot_id: string | null;
  pooled_lot_id: string | null;
  current_version?: number;
  version?: number;
  quantity: string;
  unit: LotUnit;
  unit_price: string;
  total_amount?: string;
  currency_code: string;
  incoterm: string | null;
  valid_until: string | null;
  notes: string | null;
  status: QuoteStatus | string;
  created_at: string;
  updated_at?: string;
}

export interface CreateQuoteRequest {
  rfq_id: string;
  seller_organization_id: string;
  lot_id?: string;
  pooled_lot_id?: string;
  quantity: string;
  unit: LotUnit;
  unit_price: string;
  currency_code: string;
  incoterm?: string;
  valid_until?: string;
  notes?: string;
  submit?: boolean;
  idempotency_key?: string;
}

export interface ReviseQuoteRequest {
  quantity?: string;
  unit_price?: string;
  currency_code?: string;
  incoterm?: string;
  valid_until?: string;
  notes?: string;
  submit?: boolean;
}

export interface OrderRecord {
  id: string;
  quote_id?: string;
  rfq_id?: string;
  buyer_organization_id: string;
  seller_organization_id: string;
  quantity: string;
  unit: LotUnit;
  unit_price: string;
  total_amount: string;
  currency_code: string;
  status: OrderStatus | string;
  is_escrow: false;
  payment_custody?: false;
  note?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface AcceptQuoteResponse {
  quote: Quote;
  order: OrderRecord;
  already_accepted: boolean;
}

export interface Conversation {
  id: string;
  subject: string | null;
  participant_user_ids?: string[];
  participant_ids?: string[];
  listing_id?: string | null;
  rfq_id?: string | null;
  last_message_preview?: string | null;
  last_message_at?: string | null;
  created_at: string;
}

export interface CreateConversationRequest {
  participant_user_id?: string;
  participant_org_id?: string;
  subject?: string;
  listing_id?: string;
  rfq_id?: string;
  initial_message?: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_user_id: string;
  sender_name?: string;
  body: string;
  created_at: string;
}

export interface UgcReport {
  id: string;
  reporter_user_id?: string;
  target_type: ReportTargetType | string;
  target_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
}

export interface CreateReportRequest {
  target_type: ReportTargetType;
  target_id: string;
  reason: string;
  details?: string;
}

export interface UserBlock {
  id?: string;
  blocked_user_id: string;
  blocked_user_name?: string;
  reason: string | null;
  created_at: string;
}

export interface CreateBlockRequest {
  blocked_user_id: string;
  reason?: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  document_type: string;
  verification_status: 'unverified_user_upload' | string;
  storage_ref?: string;
  created_at: string;
}

export interface ListListingsParams {
  q?: string;
  category?: string;
  grade?: string;
  origin_country?: string;
  min_qty?: string;
  max_price?: string;
  currency?: string;
  limit?: number;
  offset?: number;
}

export interface ListRfqsParams {
  q?: string;
  category?: string;
  grade?: string;
  destination_country?: string;
  status?: string;
  mine?: boolean;
  limit?: number;
  offset?: number;
}

export interface ListLotsParams {
  q?: string;
  category?: string;
  grade?: string;
  status?: string;
  org_id?: string;
}

// ============================================================================
// Phase 2 Additions — Stage 2/3 Auth, Trade Ops, Directory & Deterministic AI
// ============================================================================

export interface ForgotPasswordRequest {
  email: string;
}

export interface ForgotPasswordResponse {
  status: string;
  adapter: string;
  message: string;
  dev_token?: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
}

export interface ResetPasswordResponse {
  status: string;
}

export interface VerifyEmailRequest {
  token?: string;
}

export interface VerifyEmailResponse {
  status?: string;
  adapter?: string;
  message?: string;
  email_verified?: boolean;
  dev_token?: string;
  [key: string]: unknown;
}

export interface SupplierDirectoryItem {
  id: string;
  name: string;
  org_type: string;
  country_code: string | null;
  state_region: string | null;
  verification_status: string;
  listing_count: number;
  is_synthetic?: boolean;
}

export interface ListSuppliersParams {
  q?: string;
  org_type?: string;
  country_code?: string;
  limit?: number;
  offset?: number;
}

export type SampleStatus = 'requested' | 'accepted' | 'dispatched' | 'received' | 'rejected';

export interface SampleRequest {
  id: string;
  rfq_id?: string | null;
  listing_id?: string | null;
  buyer_organization_id: string;
  seller_organization_id: string;
  quantity: string;
  unit: LotUnit | string;
  status: SampleStatus | string;
  notes?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface CreateSampleRequest {
  rfq_id?: string;
  listing_id?: string;
  buyer_organization_id: string;
  seller_organization_id: string;
  quantity: string;
  unit: LotUnit | string;
  notes?: string;
}

export interface UpdateSampleRequest {
  status: SampleStatus;
  notes?: string;
}

export type VerificationOutcome = 'pending' | 'verified' | 'failed' | 'expired';

export interface VerificationCheck {
  id: string;
  entity_type: string;
  entity_id: string;
  check_type: string;
  source_name: string;
  source_url?: string | null;
  scope: string;
  outcome: VerificationOutcome | string;
  checked_at?: string | null;
  expires_at?: string | null;
  notes?: string | null;
  is_official_government_endorsement?: false;
  created_at?: string;
}

export interface CreateVerificationRequest {
  entity_type: string;
  entity_id: string;
  check_type: string;
  source_name: string;
  source_url?: string;
  scope: string;
  outcome: VerificationOutcome;
  checked_at?: string;
  expires_at?: string;
  notes?: string;
}

export interface ShipmentMilestone {
  id: string;
  order_id: string;
  milestone: string;
  location?: string | null;
  event_time?: string | null;
  carrier_note?: string | null;
  is_verified_live: false;
  source: string;
  created_at: string;
}

export interface CreateShipmentRequest {
  order_id: string;
  milestone: string;
  location?: string;
  event_time?: string;
  carrier_note?: string;
}

export type DisputeStatus = 'open' | 'under_review' | 'resolved' | 'closed';

export interface DisputeRecord {
  id: string;
  order_id: string;
  reason: string;
  description: string;
  status: DisputeStatus | string;
  resolution_notes?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface CreateDisputeRequest {
  order_id: string;
  reason: string;
  description: string;
}

export interface UpdateDisputeRequest {
  status: DisputeStatus;
  resolution_notes?: string;
}

export interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  body?: string;
  notification_type?: string;
  is_read?: boolean;
  read_at?: string | null;
  created_at: string;
  [key: string]: unknown;
}

export interface SourceRegistryEntry {
  id?: string;
  code: string;
  name: string;
  url: string;
  category: string;
  country_scope: string;
  description: string;
  last_reviewed_at?: string | null;
  created_at?: string;
}

export interface CreateSourceRequest {
  code: string;
  name: string;
  url: string;
  category: string;
  country_scope: string;
  description: string;
  last_reviewed_at?: string;
}

export interface CollectionEvent {
  id: string;
  organization_id: string;
  lot_id?: string | null;
  pooled_lot_id?: string | null;
  center_name: string;
  measured_weight: string;
  unit: LotUnit | string;
  moisture_pct?: string | null;
  crate_count?: number | null;
  collected_at?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface CreateCollectionRequest {
  organization_id: string;
  lot_id?: string;
  pooled_lot_id?: string;
  center_name: string;
  measured_weight: string;
  unit: LotUnit | string;
  moisture_pct?: string;
  crate_count?: number;
  collected_at?: string;
  notes?: string;
}

export interface QualityInspection {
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
  created_at: string;
}

export interface CreateInspectionRequest {
  organization_id: string;
  lot_id?: string;
  pooled_lot_id?: string;
  collection_id?: string;
  inspector_name: string;
  grade_assigned: string;
  passed: boolean;
  defect_notes?: string;
  inspected_at?: string;
}

export type PartnerJobType = 'freight' | 'warehouse' | 'lab_inspection' | 'packhouse';

export interface PartnerJob {
  id: string;
  organization_id: string;
  order_id?: string | null;
  job_type: PartnerJobType | string;
  provider_name: string;
  status: string;
  scheduled_date?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface CreatePartnerJobRequest {
  organization_id: string;
  order_id?: string;
  job_type: PartnerJobType;
  provider_name: string;
  status?: string;
  scheduled_date?: string;
  notes?: string;
}

export interface SettlementRecord {
  id: string;
  order_id: string;
  recipient_organization_id: string;
  accepted_quantity: string;
  unit: LotUnit | string;
  agreed_rate: string;
  disclosed_deductions?: string | null;
  net_amount: string;
  currency_code: string;
  payment_status?: string;
  is_escrow: false;
  notes?: string | null;
  created_at: string;
}

export interface CreateSettlementRequest {
  recipient_organization_id: string;
  accepted_quantity: string;
  unit: LotUnit | string;
  agreed_rate: string;
  disclosed_deductions?: string;
  currency_code: string;
  payment_status?: string;
  notes?: string;
}

export interface SavedSupplier {
  id: string;
  supplier_organization_id: string;
  supplier_name?: string;
  notes?: string | null;
  created_at: string;
}

export interface CreateSavedSupplierRequest {
  supplier_organization_id: string;
  notes?: string;
}

export interface DeterministicAiMeta {
  provider: 'deterministic-local' | string;
  ai_used: false;
  paid_api_required: false;
  human_review_required: true;
  auto_action_taken: false;
  prompt_injection_warnings: string[];
}

export interface AiCropDraftRequest {
  text: string;
  default_country?: string;
}
export interface AiCropDraftResponse extends DeterministicAiMeta {
  draft?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface AiRfqAssistRequest {
  text: string;
  default_destination?: string;
}
export interface AiRfqAssistResponse extends DeterministicAiMeta {
  rfq_draft?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface AiMatchExplainRequest {
  rfq_id: string;
  listing_id?: string;
}
export interface AiMatchExplainResponse extends DeterministicAiMeta {
  explanation?: string | Record<string, unknown>;
  [key: string]: unknown;
}

export interface AiResearchRequest {
  query: string;
  category?: string;
}
export interface AiResearchResponse extends DeterministicAiMeta {
  sources?: SourceRegistryEntry[];
  [key: string]: unknown;
}

export interface AiComplianceChecklistRequest {
  crop_name: string;
  origin_country: string;
  destination_country: string;
}
export interface AiComplianceChecklistResponse extends DeterministicAiMeta {
  checklist?: Array<Record<string, unknown> | string>;
  [key: string]: unknown;
}

export interface AiLandedCostRequest {
  quantity: string;
  unit: LotUnit | string;
  fob_unit_price: string;
  currency_code: string;
  freight_total?: string;
  insurance_total?: string;
  packhouse_total?: string;
  inspection_total?: string;
  port_handling_total?: string;
  duty_pct?: string;
  other_fees_total?: string;
}
export interface AiLandedCostResponse extends DeterministicAiMeta {
  total_landed_cost?: string;
  landed_cost_per_unit?: string;
  currency_code?: string;
  breakdown?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface AiMessageDraftRequest {
  purpose: string;
  recipient_name?: string;
  crop_name?: string;
  quantity?: string;
  unit?: LotUnit | string;
  price_per_unit?: string;
  currency_code?: string;
  notes?: string;
}
export interface AiMessageDraftResponse extends DeterministicAiMeta {
  subject?: string;
  body?: string;
  [key: string]: unknown;
}

export interface AiReportRequest {
  title?: string;
  order_id?: string;
  pooled_lot_id?: string;
  items?: Array<Record<string, unknown>>;
}
export interface AiReportResponse extends DeterministicAiMeta {
  report?: Record<string, unknown> | string;
  [key: string]: unknown;
}

// ============================================================================
// Stage 3 Additions — Org Invites, TOTP MFA, Saved Searches, Integration Status
// ============================================================================

export interface CreateOrgInviteRequest {
  email: string;
  role: UserRole;
}

export interface OrgInviteResponse {
  status: string;
  adapter: string;
  message: string;
  dev_token?: string | null;
}

export interface OrgInvite {
  id: string;
  organization_id: string;
  organization_name?: string | null;
  email: string;
  role: UserRole | string;
  expires_at: string;
  accepted_at?: string | null;
  created_at: string;
}

export interface AcceptOrgInviteRequest {
  token: string;
}

export interface MfaSetupResponse {
  secret: string;
  otpauth_uri: string;
  issuer: string;
  mfa_enabled: boolean;
}

export interface MfaCodeRequest {
  code: string;
}

export interface MfaStatusResponse {
  status: string;
  mfa_enabled: boolean;
}

export interface SavedSearch {
  id: string;
  name: string;
  query?: string | null;
  category_slug?: string | null;
  grade?: string | null;
  origin_country?: string | null;
  destination_country?: string | null;
  max_price?: string | null;
  currency_code?: string | null;
  alert_enabled: boolean;
  created_at: string;
}

export interface CreateSavedSearchRequest {
  name: string;
  query?: string;
  category_slug?: string;
  grade?: string;
  origin_country?: string;
  destination_country?: string;
  max_price?: string;
  currency_code?: string;
  alert_enabled?: boolean;
}

export interface IntegrationStatusResponse {
  email: Record<string, unknown>;
  storage: Record<string, unknown>;
  rate_limit: Record<string, unknown>;
  ai: Record<string, unknown>;
  payments: Record<string, unknown>;
  database: Record<string, unknown>;
}


