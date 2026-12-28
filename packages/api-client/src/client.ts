/**
 * Farmer-to-World typed REST client for /api/v1/.
 * Features:
 * - Strict base URL validation (never silently falls back to localhost in release builds)
 * - Bearer auth header injection
 * - Single-flight token refresh on 401 with safe retry once
 * - Request timeout via AbortController
 * - Offline / network error detection
 * - Structured ApiClientError responses
 */

import { validateApiBaseUrl } from './config';
import {
  ApiClientError,
  isOfflineNetworkError,
  mapHttpStatusToCode,
  parseFastApiErrorBody,
} from './errors';
import type {
  AcceptOrgInviteRequest,
  AcceptQuoteResponse,
  AddContributionRequest,
  AiComplianceChecklistRequest,
  AiComplianceChecklistResponse,
  AiCropDraftRequest,
  AiCropDraftResponse,
  AiLandedCostRequest,
  AiLandedCostResponse,
  AiMatchExplainRequest,
  AiMatchExplainResponse,
  AiMessageDraftRequest,
  AiMessageDraftResponse,
  AiReportRequest,
  AiReportResponse,
  AiResearchRequest,
  AiResearchResponse,
  AiRfqAssistRequest,
  AiRfqAssistResponse,
  CollectionEvent,
  Conversation,
  CreateBlockRequest,
  CreateCollectionRequest,
  CreateConversationRequest,
  CreateDisputeRequest,
  CreateFarmRequest,
  CreateInspectionRequest,
  CreateListingRequest,
  CreateLotRequest,
  CreateOrganizationRequest,
  CreateOrgInviteRequest,
  CreatePartnerJobRequest,
  CreatePooledLotRequest,
  CreateQuoteRequest,
  CreateReportRequest,
  CreateRfqRequest,
  CreateSampleRequest,
  CreateSavedSearchRequest,
  CreateSavedSupplierRequest,
  CreateSettlementRequest,
  CreateShipmentRequest,
  CreateSourceRequest,
  CreateVerificationRequest,
  CropCategory,
  CropLot,
  CropVariety,
  DeleteAccountRequest,
  DeleteAccountResponse,
  DisputeRecord,
  DocumentRecord,
  Farm,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  HealthResponse,
  IntegrationStatusResponse,
  InviteMemberRequest,
  ListListingsParams,
  ListLotsParams,
  ListRfqsParams,
  ListSuppliersParams,
  LoginRequest,
  LotLedgerEntry,
  MatchResponse,
  Message,
  MfaCodeRequest,
  MfaSetupResponse,
  MfaStatusResponse,
  NotificationItem,
  OrderRecord,
  Organization,
  OrganizationMember,
  OrgInvite,
  OrgInviteResponse,
  PaginatedResponse,
  PartnerJob,
  PooledLot,
  PooledLotContribution,
  PublicListing,
  QualityInspection,
  Quote,
  RegisterRequest,
  ResetPasswordRequest,
  ResetPasswordResponse,
  ReviseQuoteRequest,
  RfqItem,
  SampleRequest,
  SavedSearch,
  SavedSupplier,
  SettlementRecord,
  ShipmentMilestone,
  SourceRegistryEntry,
  SupplierDirectoryItem,
  TokenResponse,
  UgcReport,
  UpdateDisputeRequest,
  UpdateLotRequest,
  UpdateProfileRequest,
  UpdateSampleRequest,
  UserBlock,
  UserProfile,
  VerificationCheck,
  VerifyEmailRequest,
  VerifyEmailResponse,
} from './types';

export interface TokenStorageAdapter {
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  setTokens(tokens: { access_token: string; refresh_token: string }): Promise<void>;
  clearTokens(): Promise<void>;
}

export interface ApiClientConfig {
  baseUrl: string | undefined | null;
  isDev: boolean;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  tokenStorage?: TokenStorageAdapter;
  onSessionExpired?: () => void;
  onTokensRefreshed?: (tokens: TokenResponse) => void;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  auth?: boolean;
  timeoutMs?: number;
  _retriedAfterRefresh?: boolean;
}

export class FarmerToWorldClient {
  private readonly isDev: boolean;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly tokenStorage?: TokenStorageAdapter;
  private readonly onSessionExpired?: () => void;
  private readonly onTokensRefreshed?: (tokens: TokenResponse) => void;
  private readonly validatedUrlResult: ReturnType<typeof validateApiBaseUrl>;
  private refreshInFlight: Promise<boolean> | null = null;

  constructor(config: ApiClientConfig) {
    this.isDev = config.isDev;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.fetchImpl = config.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.tokenStorage = config.tokenStorage;
    this.onSessionExpired = config.onSessionExpired;
    this.onTokensRefreshed = config.onTokensRefreshed;
    this.validatedUrlResult = validateApiBaseUrl(config.baseUrl, { isDev: this.isDev });
  }

  public isConfigured(): boolean {
    return this.validatedUrlResult.ok;
  }

  public getConfigurationError(): { code: string; reason: string } | null {
    if (this.validatedUrlResult.ok) return null;
    return {
      code: this.validatedUrlResult.code,
      reason: this.validatedUrlResult.reason,
    };
  }

  public getBaseUrl(): string | null {
    return this.validatedUrlResult.ok ? this.validatedUrlResult.baseUrl : null;
  }

  private buildUrl(path: string, query?: RequestOptions['query']): string {
    if (!this.validatedUrlResult.ok) {
      throw new ApiClientError({
        code: 'CONFIG_ERROR',
        detail: this.validatedUrlResult.reason,
        isConfigError: true,
      });
    }
    const base = this.validatedUrlResult.baseUrl;
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${base}${normalizedPath}`);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }
    return url.toString();
  }

  private async tryRefreshToken(): Promise<boolean> {
    if (!this.tokenStorage) return false;
    if (this.refreshInFlight) return this.refreshInFlight;

    this.refreshInFlight = (async () => {
      const refreshToken = await this.tokenStorage!.getRefreshToken();
      if (!refreshToken) return false;
      try {
        const res = await this.request<TokenResponse>('/api/v1/auth/refresh', {
          method: 'POST',
          body: { refresh_token: refreshToken },
          auth: false,
          _retriedAfterRefresh: true,
        });
        await this.tokenStorage!.setTokens({
          access_token: res.access_token,
          refresh_token: res.refresh_token,
        });
        this.onTokensRefreshed?.(res);
        return true;
      } catch (err) {
        if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
          await this.tokenStorage!.clearTokens();
          this.onSessionExpired?.();
        }
        return false;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  public async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const method = options.method ?? 'GET';
    const requiresAuth = options.auth ?? true;
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    if (options.body !== undefined && !isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    if (requiresAuth && this.tokenStorage) {
      const token = await this.tokenStorage.getAccessToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method,
        headers,
        body:
          options.body === undefined
            ? undefined
            : isFormData
              ? (options.body as FormData)
              : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ApiClientError({
          code: 'TIMEOUT',
          detail: 'The request timed out. Check your connection and try again.',
          isOffline: false,
          cause: err,
        });
      }
      if (isOfflineNetworkError(err)) {
        throw new ApiClientError({
          code: 'OFFLINE',
          detail: 'No connection to the server. Your offline drafts remain safely saved on this device.',
          isOffline: true,
          cause: err,
        });
      }
      throw new ApiClientError({
        code: 'NETWORK_ERROR',
        detail: err instanceof Error ? err.message : 'Unable to reach server.',
        cause: err,
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 401 && requiresAuth && !options._retriedAfterRefresh && this.tokenStorage) {
      const refreshed = await this.tryRefreshToken();
      if (refreshed) {
        return this.request<T>(path, { ...options, _retriedAfterRefresh: true });
      }
      throw new ApiClientError({
        code: 'AUTH_EXPIRED',
        status: 401,
        detail: 'Your session expired. Please sign in again.',
        isAuthExpired: true,
      });
    }

    const contentType = response.headers.get('content-type') ?? '';
    let parsedBody: unknown = null;
    if (response.status !== 204) {
      if (contentType.includes('application/json')) {
        try {
          parsedBody = await response.json();
        } catch {
          parsedBody = null;
        }
      } else {
        try {
          const text = await response.text();
          parsedBody = text ? { detail: text } : null;
        } catch {
          parsedBody = null;
        }
      }
    }

    if (!response.ok) {
      const parsedErr = parseFastApiErrorBody(parsedBody, response.status);
      throw new ApiClientError({
        code: mapHttpStatusToCode(response.status),
        status: response.status,
        detail: parsedErr.detail,
        fieldErrors: parsedErr.fieldErrors,
      });
    }

    return parsedBody as T;
  }

  // Health
  health() {
    return this.request<HealthResponse>('/health', { auth: false });
  }
  ready() {
    return this.request<HealthResponse>('/ready', { auth: false });
  }

  // Auth
  async register(payload: RegisterRequest): Promise<TokenResponse> {
    const tokens = await this.request<TokenResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: payload,
      auth: false,
    });
    if (this.tokenStorage) {
      await this.tokenStorage.setTokens({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
      });
    }
    return tokens;
  }

  async login(payload: LoginRequest): Promise<TokenResponse> {
    const tokens = await this.request<TokenResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: payload,
      auth: false,
    });
    if (this.tokenStorage) {
      await this.tokenStorage.setTokens({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
      });
    }
    return tokens;
  }

  async logout(): Promise<{ status: string }> {
    const refreshToken = this.tokenStorage ? await this.tokenStorage.getRefreshToken() : null;
    try {
      return await this.request<{ status: string }>('/api/v1/auth/logout', {
        method: 'POST',
        body: refreshToken ? { refresh_token: refreshToken } : {},
        auth: false,
      });
    } finally {
      if (this.tokenStorage) {
        await this.tokenStorage.clearTokens();
      }
    }
  }

  async deleteAccount(payload: DeleteAccountRequest): Promise<DeleteAccountResponse> {
    const res = await this.request<DeleteAccountResponse>('/api/v1/auth/account', {
      method: 'DELETE',
      body: payload,
    });
    if (this.tokenStorage) {
      await this.tokenStorage.clearTokens();
    }
    return res;
  }

  // User & Organizations
  getMe() {
    return this.request<UserProfile>('/api/v1/me');
  }
  updateMe(payload: UpdateProfileRequest) {
    return this.request<UserProfile>('/api/v1/me', { method: 'PATCH', body: payload });
  }
  listOrganizations() {
    return this.request<Organization[]>('/api/v1/organizations');
  }
  createOrganization(payload: CreateOrganizationRequest) {
    return this.request<Organization>('/api/v1/organizations', { method: 'POST', body: payload });
  }
  getOrganization(orgId: string) {
    return this.request<Organization>(`/api/v1/organizations/${encodeURIComponent(orgId)}`);
  }
  listOrganizationMembers(orgId: string) {
    return this.request<OrganizationMember[]>(
      `/api/v1/organizations/${encodeURIComponent(orgId)}/members`
    );
  }
  inviteOrganizationMember(orgId: string, payload: InviteMemberRequest) {
    return this.request<OrganizationMember>(
      `/api/v1/organizations/${encodeURIComponent(orgId)}/members`,
      { method: 'POST', body: payload }
    );
  }

  // Catalog & Farms
  listCategories() {
    return this.request<CropCategory[]>('/api/v1/catalog/categories', { auth: false });
  }
  listVarieties(categoryId?: string) {
    return this.request<CropVariety[]>('/api/v1/catalog/varieties', {
      auth: false,
      query: { category_id: categoryId },
    });
  }
  listFarms() {
    return this.request<Farm[]>('/api/v1/farms');
  }
  createFarm(payload: CreateFarmRequest) {
    return this.request<Farm>('/api/v1/farms', { method: 'POST', body: payload });
  }
  updateFarm(farmId: string, payload: Partial<CreateFarmRequest>) {
    return this.request<Farm>(`/api/v1/farms/${encodeURIComponent(farmId)}`, {
      method: 'PATCH',
      body: payload,
    });
  }

  // Lots
  listLots(params?: ListLotsParams) {
    return this.request<CropLot[]>('/api/v1/lots', {
      query: params as Record<string, string | undefined>,
    });
  }
  createLot(payload: CreateLotRequest) {
    return this.request<CropLot>('/api/v1/lots', { method: 'POST', body: payload });
  }
  getLot(lotId: string) {
    return this.request<CropLot>(`/api/v1/lots/${encodeURIComponent(lotId)}`);
  }
  updateLot(lotId: string, payload: UpdateLotRequest) {
    return this.request<CropLot>(`/api/v1/lots/${encodeURIComponent(lotId)}`, {
      method: 'PATCH',
      body: payload,
    });
  }
  getLotLedger(lotId: string) {
    return this.request<LotLedgerEntry[]>(`/api/v1/lots/${encodeURIComponent(lotId)}/ledger`);
  }
  publishLot(lotId: string) {
    return this.request<CropLot>(`/api/v1/lots/${encodeURIComponent(lotId)}/publish`, {
      method: 'POST',
    });
  }

  // FPO Pooling
  listPooledLots() {
    return this.request<PooledLot[]>('/api/v1/pooled-lots');
  }
  createPooledLot(payload: CreatePooledLotRequest) {
    return this.request<PooledLot>('/api/v1/pooled-lots', { method: 'POST', body: payload });
  }
  getPooledLot(pooledLotId: string) {
    return this.request<PooledLot>(`/api/v1/pooled-lots/${encodeURIComponent(pooledLotId)}`);
  }
  addPooledLotContribution(pooledLotId: string, payload: AddContributionRequest) {
    return this.request<PooledLotContribution>(
      `/api/v1/pooled-lots/${encodeURIComponent(pooledLotId)}/contributions`,
      { method: 'POST', body: payload }
    );
  }
  removePooledLotContribution(pooledLotId: string, contributionId: string) {
    return this.request<{ status: string }>(
      `/api/v1/pooled-lots/${encodeURIComponent(pooledLotId)}/contributions/${encodeURIComponent(contributionId)}`,
      { method: 'DELETE' }
    );
  }

  // Public Listings
  listListings(params?: ListListingsParams) {
    return this.request<PaginatedResponse<PublicListing>>('/api/v1/listings', {
      auth: false,
      query: params as Record<string, string | number | undefined>,
    });
  }
  listMyListings() {
    return this.request<PublicListing[]>('/api/v1/listings/mine');
  }
  createListing(payload: CreateListingRequest) {
    return this.request<PublicListing>('/api/v1/listings', { method: 'POST', body: payload });
  }
  getListing(listingId: string) {
    return this.request<PublicListing>(`/api/v1/listings/${encodeURIComponent(listingId)}`, {
      auth: false,
    });
  }

  // RFQs
  listRfqs(params?: ListRfqsParams) {
    return this.request<PaginatedResponse<RfqItem>>('/api/v1/rfqs', {
      query: params as Record<string, string | number | boolean | undefined>,
    });
  }
  createRfq(payload: CreateRfqRequest) {
    return this.request<RfqItem>('/api/v1/rfqs', { method: 'POST', body: payload });
  }
  getRfq(rfqId: string) {
    return this.request<RfqItem>(`/api/v1/rfqs/${encodeURIComponent(rfqId)}`);
  }
  updateRfq(rfqId: string, payload: Partial<CreateRfqRequest>) {
    return this.request<RfqItem>(`/api/v1/rfqs/${encodeURIComponent(rfqId)}`, {
      method: 'PATCH',
      body: payload,
    });
  }
  closeRfq(rfqId: string) {
    return this.request<RfqItem>(`/api/v1/rfqs/${encodeURIComponent(rfqId)}/close`, {
      method: 'POST',
    });
  }

  // Deterministic Matching (no AI required)
  getMatchesForRfq(rfqId: string) {
    return this.request<MatchResponse>(`/api/v1/matches/for-rfq/${encodeURIComponent(rfqId)}`);
  }
  getMatchesForLot(lotId: string) {
    return this.request<MatchResponse>(`/api/v1/matches/for-lot/${encodeURIComponent(lotId)}`);
  }

  // Quotes
  listQuotes() {
    return this.request<Quote[]>('/api/v1/quotes');
  }
  createQuote(payload: CreateQuoteRequest) {
    return this.request<Quote>('/api/v1/quotes', { method: 'POST', body: payload });
  }
  getQuote(quoteId: string) {
    return this.request<Quote>(`/api/v1/quotes/${encodeURIComponent(quoteId)}`);
  }
  reviseQuote(quoteId: string, payload: ReviseQuoteRequest) {
    return this.request<Quote>(`/api/v1/quotes/${encodeURIComponent(quoteId)}/revise`, {
      method: 'POST',
      body: payload,
    });
  }
  submitQuote(quoteId: string) {
    return this.request<Quote>(`/api/v1/quotes/${encodeURIComponent(quoteId)}/submit`, {
      method: 'POST',
    });
  }
  rejectQuote(quoteId: string) {
    return this.request<Quote>(`/api/v1/quotes/${encodeURIComponent(quoteId)}/reject`, {
      method: 'POST',
    });
  }
  acceptQuote(quoteId: string, idempotencyKey?: string) {
    return this.request<AcceptQuoteResponse>(
      `/api/v1/quotes/${encodeURIComponent(quoteId)}/accept`,
      {
        method: 'POST',
        body: idempotencyKey ? { idempotency_key: idempotencyKey } : {},
      }
    );
  }

  // Orders (manual records only — no escrow/payment custody)
  listOrders() {
    return this.request<OrderRecord[]>('/api/v1/orders');
  }
  getOrder(orderId: string) {
    return this.request<OrderRecord>(`/api/v1/orders/${encodeURIComponent(orderId)}`);
  }
  updateOrderStatus(orderId: string, status: string, note?: string) {
    return this.request<OrderRecord>(`/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      body: { status, note },
    });
  }

  // Conversations & Messages
  listConversations() {
    return this.request<Conversation[]>('/api/v1/conversations');
  }
  createConversation(payload: CreateConversationRequest) {
    return this.request<Conversation>('/api/v1/conversations', { method: 'POST', body: payload });
  }
  listMessages(conversationId: string) {
    return this.request<Message[]>(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`
    );
  }
  sendMessage(conversationId: string, body: string) {
    return this.request<Message>(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: 'POST', body: { body } }
    );
  }

  // UGC Safety (Reports & Blocks)
  createReport(payload: CreateReportRequest) {
    return this.request<UgcReport>('/api/v1/reports', { method: 'POST', body: payload });
  }
  listMyReports() {
    return this.request<UgcReport[]>('/api/v1/reports/mine');
  }
  listBlocks() {
    return this.request<UserBlock[]>('/api/v1/blocks');
  }
  blockUser(payload: CreateBlockRequest) {
    return this.request<UserBlock>('/api/v1/blocks', { method: 'POST', body: payload });
  }
  unblockUser(blockedUserId: string) {
    return this.request<{ status: string }>(`/api/v1/blocks/${encodeURIComponent(blockedUserId)}`, {
      method: 'DELETE',
    });
  }

  // Documents
  listDocuments() {
    return this.request<DocumentRecord[]>('/api/v1/documents');
  }

  // ========================================================================
  // Phase 2 Additions — Auth recovery, Suppliers, Trade Ops, Deterministic AI
  // ========================================================================

  // Auth recovery & email verification (local dev adapter when no SMTP configured)
  forgotPassword(payload: ForgotPasswordRequest) {
    return this.request<ForgotPasswordResponse>('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  }
  resetPassword(payload: ResetPasswordRequest) {
    return this.request<ResetPasswordResponse>('/api/v1/auth/reset', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  }
  verifyEmail(payload: VerifyEmailRequest = {}) {
    return this.request<VerifyEmailResponse>('/api/v1/auth/verify-email', {
      method: 'POST',
      body: payload,
      auth: !payload.token,
    });
  }

  // Public supplier directory
  listSuppliers(params?: ListSuppliersParams) {
    return this.request<PaginatedResponse<SupplierDirectoryItem>>('/api/v1/suppliers', {
      auth: false,
      query: params as Record<string, string | number | undefined>,
    });
  }

  // Samples
  listSamples() {
    return this.request<SampleRequest[]>('/api/v1/samples');
  }
  createSample(payload: CreateSampleRequest) {
    return this.request<SampleRequest>('/api/v1/samples', { method: 'POST', body: payload });
  }
  updateSample(sampleId: string, payload: UpdateSampleRequest) {
    return this.request<SampleRequest>(`/api/v1/samples/${encodeURIComponent(sampleId)}`, {
      method: 'PATCH',
      body: payload,
    });
  }

  // Verifications (independent checks — never official government endorsements)
  listVerifications(query?: { entity_type?: string; entity_id?: string }) {
    return this.request<VerificationCheck[]>('/api/v1/verifications', { query });
  }
  createVerification(payload: CreateVerificationRequest) {
    return this.request<VerificationCheck>('/api/v1/verifications', {
      method: 'POST',
      body: payload,
    });
  }

  // Shipments (manual milestones only — is_verified_live: false)
  listShipments(query?: { order_id?: string }) {
    return this.request<ShipmentMilestone[]>('/api/v1/shipments', { query });
  }
  createShipment(payload: CreateShipmentRequest) {
    return this.request<ShipmentMilestone>('/api/v1/shipments', {
      method: 'POST',
      body: payload,
    });
  }

  // Disputes
  listDisputes(query?: { order_id?: string }) {
    return this.request<DisputeRecord[]>('/api/v1/disputes', { query });
  }
  createDispute(payload: CreateDisputeRequest) {
    return this.request<DisputeRecord>('/api/v1/disputes', { method: 'POST', body: payload });
  }
  updateDispute(disputeId: string, payload: UpdateDisputeRequest) {
    return this.request<DisputeRecord>(`/api/v1/disputes/${encodeURIComponent(disputeId)}`, {
      method: 'PATCH',
      body: payload,
    });
  }

  // Notifications
  listNotifications() {
    return this.request<NotificationItem[]>('/api/v1/notifications');
  }
  markNotificationRead(notificationId: string) {
    return this.request<NotificationItem>(
      `/api/v1/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: 'POST' }
    );
  }

  // Official Source Registry
  listSources(query?: { category?: string; country_scope?: string }) {
    return this.request<SourceRegistryEntry[]>('/api/v1/sources', { auth: false, query });
  }
  createSource(payload: CreateSourceRequest) {
    return this.request<SourceRegistryEntry>('/api/v1/sources', {
      method: 'POST',
      body: payload,
    });
  }

  // FPO Collections & Quality Inspections
  listCollections(query?: { organization_id?: string; lot_id?: string; pooled_lot_id?: string }) {
    return this.request<CollectionEvent[]>('/api/v1/collections', { query });
  }
  createCollection(payload: CreateCollectionRequest) {
    return this.request<CollectionEvent>('/api/v1/collections', {
      method: 'POST',
      body: payload,
    });
  }
  listInspections(query?: { organization_id?: string; lot_id?: string; pooled_lot_id?: string }) {
    return this.request<QualityInspection[]>('/api/v1/inspections', { query });
  }
  createInspection(payload: CreateInspectionRequest) {
    return this.request<QualityInspection>('/api/v1/inspections', {
      method: 'POST',
      body: payload,
    });
  }

  // Service Partner Jobs
  listPartnerJobs(query?: { organization_id?: string; order_id?: string; job_type?: string }) {
    return this.request<PartnerJob[]>('/api/v1/partners/jobs', { query });
  }
  createPartnerJob(payload: CreatePartnerJobRequest) {
    return this.request<PartnerJob>('/api/v1/partners/jobs', {
      method: 'POST',
      body: payload,
    });
  }

  // Order Settlements (manual reconciliation records — is_escrow: false)
  listSettlements(orderId: string) {
    return this.request<SettlementRecord[]>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/settlements`
    );
  }
  createSettlement(orderId: string, payload: CreateSettlementRequest) {
    return this.request<SettlementRecord>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/settlements`,
      { method: 'POST', body: payload }
    );
  }

  // Buyer Saved Suppliers
  listSavedSuppliers() {
    return this.request<SavedSupplier[]>('/api/v1/saved-suppliers');
  }
  saveSupplier(payload: CreateSavedSupplierRequest) {
    return this.request<SavedSupplier>('/api/v1/saved-suppliers', {
      method: 'POST',
      body: payload,
    });
  }
  removeSavedSupplier(savedSupplierId: string) {
    return this.request<{ status: string }>(
      `/api/v1/saved-suppliers/${encodeURIComponent(savedSupplierId)}`,
      { method: 'DELETE' }
    );
  }

  // 8 Deterministic-Local Trade Intelligence Modules (/api/v1/ai/*)
  aiCropDraft(payload: AiCropDraftRequest) {
    return this.request<AiCropDraftResponse>('/api/v1/ai/crop-draft', {
      method: 'POST',
      body: payload,
    });
  }
  aiRfqAssist(payload: AiRfqAssistRequest) {
    return this.request<AiRfqAssistResponse>('/api/v1/ai/rfq-assist', {
      method: 'POST',
      body: payload,
    });
  }
  aiMatchExplain(payload: AiMatchExplainRequest) {
    return this.request<AiMatchExplainResponse>('/api/v1/ai/match-explain', {
      method: 'POST',
      body: payload,
    });
  }
  aiResearch(payload: AiResearchRequest) {
    return this.request<AiResearchResponse>('/api/v1/ai/research', {
      method: 'POST',
      body: payload,
    });
  }
  aiComplianceChecklist(payload: AiComplianceChecklistRequest) {
    return this.request<AiComplianceChecklistResponse>('/api/v1/ai/compliance-checklist', {
      method: 'POST',
      body: payload,
    });
  }
  aiLandedCost(payload: AiLandedCostRequest) {
    return this.request<AiLandedCostResponse>('/api/v1/ai/landed-cost', {
      method: 'POST',
      body: payload,
    });
  }
  aiMessageDraft(payload: AiMessageDraftRequest) {
    return this.request<AiMessageDraftResponse>('/api/v1/ai/message-draft', {
      method: 'POST',
      body: payload,
    });
  }
  aiReport(payload: AiReportRequest) {
    return this.request<AiReportResponse>('/api/v1/ai/report', {
      method: 'POST',
      body: payload,
    });
  }

  // ========================================================================
  // Stage 3 Additions — Binary Docs, Org Invites, TOTP MFA, Saved Searches
  // ========================================================================

  uploadDocument(formData: FormData) {
    return this.request<DocumentRecord>('/api/v1/documents/upload', {
      method: 'POST',
      body: formData,
    });
  }
  downloadDocumentUrl(docId: string): string | null {
    const base = this.getBaseUrl();
    if (!base) return null;
    return `${base}/api/v1/documents/${encodeURIComponent(docId)}/download`;
  }

  createOrgInvite(orgId: string, payload: CreateOrgInviteRequest) {
    return this.request<OrgInviteResponse>(
      `/api/v1/organizations/${encodeURIComponent(orgId)}/invites`,
      { method: 'POST', body: payload }
    );
  }
  listMyOrgInvites() {
    return this.request<OrgInvite[]>('/api/v1/organizations/invites/mine');
  }
  acceptOrgInvite(payload: AcceptOrgInviteRequest) {
    return this.request<OrganizationMember>('/api/v1/organizations/invites/accept', {
      method: 'POST',
      body: payload,
    });
  }

  mfaSetup() {
    return this.request<MfaSetupResponse>('/api/v1/auth/mfa/setup', { method: 'POST' });
  }
  mfaVerify(payload: MfaCodeRequest) {
    return this.request<MfaStatusResponse>('/api/v1/auth/mfa/verify', {
      method: 'POST',
      body: payload,
    });
  }
  mfaDisable(payload: MfaCodeRequest) {
    return this.request<MfaStatusResponse>('/api/v1/auth/mfa/disable', {
      method: 'POST',
      body: payload,
    });
  }

  listSavedSearches() {
    return this.request<SavedSearch[]>('/api/v1/saved-searches');
  }
  createSavedSearch(payload: CreateSavedSearchRequest) {
    return this.request<SavedSearch>('/api/v1/saved-searches', {
      method: 'POST',
      body: payload,
    });
  }
  deleteSavedSearch(searchId: string) {
    return this.request<{ status: string }>(
      `/api/v1/saved-searches/${encodeURIComponent(searchId)}`,
      { method: 'DELETE' }
    );
  }

  getIntegrationStatus() {
    return this.request<IntegrationStatusResponse>('/api/v1/integration-status');
  }
}
