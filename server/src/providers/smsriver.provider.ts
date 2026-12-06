import type { SmsProvider } from './provider.interface.ts';
import type {
  NormalizedCountry,
  NormalizedMessage,
  NormalizedPhoneNumber,
  NormalizedProviderPayload,
  ProviderHealthStatus,
} from './provider.types.ts';

/**
 * SMSRiver Adapter
 * Investigation summary:
 * - Official site: https://smsriver.com/
 * - SMSRiver provides a web interface for temporary numbers, but does not publish
 *   an official unauthenticated REST API or documented public endpoint permitting
 *   programmatic redistribution on third-party websites.
 * - Per SMS HUB policy, HTML scraping and endpoint fabrication are strictly prohibited.
 * - Therefore, this adapter reports unavailable/disabled status with an explicit explanation.
 */
export class SmsRiverProvider implements SmsProvider {
  readonly slug = 'smsriver';
  readonly name = 'SMSRiver';
  readonly website = 'https://smsriver.com';
  readonly authorized = false;

  private readonly unavailableReason =
    'SMSRiver does not publish an official unauthenticated public API for third-party redistribution. Disabled by default to comply with provider restrictions and avoid unauthorized scraping.';

  async getCountries(): Promise<NormalizedCountry[]> {
    return [];
  }

  async getNumbers(_countryCode: string): Promise<NormalizedPhoneNumber[]> {
    return [];
  }

  async getMessages(_number: string): Promise<NormalizedMessage[]> {
    return [];
  }

  async getStatus(): Promise<ProviderHealthStatus> {
    return {
      slug: this.slug,
      name: this.name,
      website: this.website,
      available: false,
      authorized: false,
      status: 'unavailable',
      reason: this.unavailableReason,
      checkedAt: new Date().toISOString(),
    };
  }

  normalizeResponse(_raw: unknown): NormalizedProviderPayload {
    return {
      countries: [],
      numbers: [],
      messages: [],
    };
  }
}
