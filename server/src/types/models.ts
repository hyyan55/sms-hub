export type ProviderStatus = 'operational' | 'degraded' | 'unavailable' | 'disabled';
export type NumberStatus = 'active' | 'archived' | 'unavailable';
export type SyncStatus = 'success' | 'partial' | 'failed';
export type RemovalStatus = 'pending' | 'approved' | 'rejected';

export interface CountryRecord {
  id: string;
  name: string;
  isoCode: string;
  callingCode: string;
  flag: string;
  createdAt: string;
}

export interface ProviderRecord {
  id: string;
  name: string;
  slug: string;
  website: string;
  enabled: boolean;
  status: ProviderStatus;
  statusReason: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PhoneNumberRecord {
  id: string;
  providerId: string;
  countryId: string;
  number: string;
  rawLocalNumber: string;
  maskedNumber: string;
  status: NumberStatus;
  isDemo: boolean;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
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
  createdAt: string;
}

export interface AdminRecord {
  id: string;
  username: string;
  passwordHash: string;
  role: 'superadmin' | 'moderator';
  createdAt: string;
}

export interface SyncLogRecord {
  id: string;
  providerId: string;
  status: SyncStatus;
  numbersFetched: number;
  messagesFetched: number;
  error: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface AppSettingRecord {
  id: string;
  key: string;
  value: string;
  updatedAt: string;
}

export interface RemovalRequestRecord {
  id: string;
  messageId: string;
  reason: string;
  status: RemovalStatus;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  adminUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface SystemSettingsMap {
  numberSyncIntervalSec: number;
  messageRefreshIntervalSec: number;
  healthCheckIntervalSec: number;
  retentionDays: number;
  paginationLimit: number;
  publicVisibility: boolean;
  maintenanceMode: boolean;
  demoMode: boolean;
}
