import type {
  NormalizedCountry,
  NormalizedMessage,
  NormalizedPhoneNumber,
  NormalizedProviderPayload,
  ProviderHealthStatus,
} from './provider.types.ts';

export interface SmsProvider {
  readonly slug: string;
  readonly name: string;
  readonly website: string;
  readonly authorized: boolean;

  getCountries(): Promise<NormalizedCountry[]>;
  getNumbers(countryCode: string): Promise<NormalizedPhoneNumber[]>;
  getMessages(number: string, countryCode?: string): Promise<NormalizedMessage[]>;
  getStatus(): Promise<ProviderHealthStatus>;
  normalizeResponse(raw: unknown): NormalizedProviderPayload;
}
