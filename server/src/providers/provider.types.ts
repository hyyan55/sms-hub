import type { ProviderStatus } from '../types/models.ts';

export interface NormalizedCountry {
  isoCode: string;
  name: string;
  callingCode: string;
  flag: string;
  providerCountryCode: string;
}

export interface NormalizedPhoneNumber {
  number: string;
  rawLocalNumber: string;
  maskedNumber: string;
  countryIsoCode: string;
  countryName: string;
  callingCode: string;
  flag: string;
  status: 'active' | 'archived' | 'unavailable';
  lastSeenAt: string;
}

export interface NormalizedMessage {
  providerMessageId: string | null;
  sender: string;
  content: string;
  verificationCode: string | null;
  receivedAt: string;
  contentHash: string;
  sourceName: string;
}

export interface ProviderHealthStatus {
  slug: string;
  name: string;
  website: string;
  available: boolean;
  authorized: boolean;
  status: ProviderStatus;
  reason: string;
  checkedAt: string;
}

export interface NormalizedProviderPayload {
  countries: NormalizedCountry[];
  numbers: NormalizedPhoneNumber[];
  messages: NormalizedMessage[];
}
