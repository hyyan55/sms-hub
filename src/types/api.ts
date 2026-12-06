export interface CountrySummary {
  id: string;
  name: string;
  isoCode: string;
  callingCode: string;
  flag: string;
  availableNumbers: number;
  providers: string[];
  lastSyncAt: string | null;
  hasDemoNumbers: boolean;
}

export interface ProviderSummary {
  id: string;
  name: string;
  slug: string;
  website: string;
  enabled: boolean;
  status: 'operational' | 'degraded' | 'unavailable' | 'disabled';
  statusReason: string | null;
  lastSyncAt: string | null;
  lastError?: string | null;
  isDemo: boolean;
}

export interface PhoneNumberSummary {
  id: string;
  number: string;
  maskedNumber: string;
  status: 'active' | 'archived' | 'unavailable';
  isDemo: boolean;
  lastSeenAt: string;
  updatedAt: string;
  createdAt: string;
  messageCount: number;
  lastMessageAt: string | null;
  country: {
    id: string;
    name: string;
    isoCode: string;
    callingCode: string;
    flag: string;
  };
  provider: {
    id: string;
    name: string;
    slug: string;
    status: string;
    lastSyncAt?: string | null;
    isDemo?: boolean;
  };
}

export interface MessageItem {
  id: string;
  phoneNumberId: string;
  providerMessageId: string | null;
  sender: string;
  content: string;
  verificationCode: string | null;
  receivedAt: string;
  contentHash: string;
  sourceName: string;
  isDemo: boolean;
  maskedNumber?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface StatisticsResponse {
  totalNumbers: number;
  totalCountries: number;
  activeProviders: number;
  totalProviders: number;
  publishedMessages: number;
  providerFailures: number;
  latestSyncAt: string | null;
  pendingRemovalRequests: number;
  demoMode: boolean;
}

export interface PublicConfigResponse {
  siteName: string;
  messageRefreshIntervalSec: number;
  paginationLimit: number;
  maintenanceMode: boolean;
  publicVisibility: boolean;
  demoMode: boolean;
}

export interface SystemSettings {
  numberSyncIntervalSec: number;
  messageRefreshIntervalSec: number;
  healthCheckIntervalSec: number;
  retentionDays: number;
  paginationLimit: number;
  publicVisibility: boolean;
  maintenanceMode: boolean;
  demoMode: boolean;
}

export interface SyncLogItem {
  id: string;
  providerId: string;
  providerName: string;
  providerSlug: string;
  status: 'success' | 'partial' | 'failed';
  numbersFetched: number;
  messagesFetched: number;
  error: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface AuditLogItem {
  id: string;
  adminUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface RemovalRequestItem {
  id: string;
  messageId: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  messagePreview?: string;
  sender?: string;
}
