import type { SmsProvider } from './provider.interface.ts';
import type {
  NormalizedCountry,
  NormalizedMessage,
  NormalizedPhoneNumber,
  NormalizedProviderPayload,
  ProviderHealthStatus,
} from './provider.types.ts';
import {
  computeMessageHash,
  extractVerificationCode,
  formatReadablePhone,
  maskPhoneNumber,
  normalizeE164,
  resolveCountryMeta,
} from '../utils/phone.ts';

interface OnlineSimCountryRaw {
  country?: number | string;
  country_text?: string;
  country_original?: string;
}

interface OnlineSimNumberRaw {
  country?: number | string;
  country_original?: string;
  data_humans?: string;
  full_number?: string;
  is_archive?: boolean;
}

interface OnlineSimMessageRaw {
  id?: number | string;
  text?: string;
  in_number?: string;
  my_number?: string;
  created_at?: string;
  code?: string;
}

interface OnlineSimFreeListResponse {
  response?: number | string;
  countries?: OnlineSimCountryRaw[];
  numbers?: Record<string, OnlineSimNumberRaw> | OnlineSimNumberRaw[];
  messages?: {
    data?: OnlineSimMessageRaw[];
    country?: number | string;
    number?: string;
  };
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const DEFAULT_BASE_URL = 'https://onlinesim.io/api/getFreeList';

export class OnlineSimProvider implements SmsProvider {
  readonly slug = 'onlinesim';
  readonly name = 'OnlineSim';
  readonly website = 'https://onlinesim.io';
  readonly authorized = true;

  private readonly baseUrl: string;
  private readonly fetcher: FetchLike;
  private readonly cache = new Map<string, { expiresAt: number; data: OnlineSimFreeListResponse }>();
  private readonly inFlight = new Map<string, Promise<OnlineSimFreeListResponse>>();

  constructor(options: { baseUrl?: string; fetcher?: FetchLike } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetcher = options.fetcher ?? ((url, init) => fetch(url, init));
  }

  private async fetchEndpoint(params: Record<string, string>): Promise<OnlineSimFreeListResponse> {
    const query = new URLSearchParams({ lang: 'en', ...params });
    const url = `${this.baseUrl}?${query.toString()}`;
    const cacheKey = url;

    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const existingFlight = this.inFlight.get(cacheKey);
    if (existingFlight) {
      return existingFlight;
    }

    const promise = this.fetchWithBackoff(url).then((data) => {
      this.cache.set(cacheKey, { expiresAt: Date.now() + 5000, data });
      return data;
    });

    this.inFlight.set(cacheKey, promise);
    try {
      return await promise;
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  private async fetchWithBackoff(url: string): Promise<OnlineSimFreeListResponse> {
    let lastError: Error | null = null;
    const maxAttempts = 3;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const res = await this.fetcher(url, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': 'SMS-HUB-Public-Aggregator/1.0',
          },
          signal: AbortSignal.timeout(8000),
        });

        if (res.status === 429 || res.status >= 500) {
          throw new Error(`OnlineSim upstream HTTP ${res.status}`);
        }
        if (!res.ok) {
          throw new Error(`OnlineSim HTTP ${res.status}`);
        }

        const json = (await res.json()) as OnlineSimFreeListResponse;
        if (!json || typeof json !== 'object' || Number(json.response) !== 1) {
          throw new Error('OnlineSim returned an invalid or unsuccessful payload');
        }
        return json;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('OnlineSim request failed');
        if (attempt < maxAttempts - 1) {
          const delayMs = 400 * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
    }

    throw lastError ?? new Error('OnlineSim unavailable');
  }

  normalizeResponse(raw: unknown): NormalizedProviderPayload {
    if (!raw || typeof raw !== 'object') {
      return { countries: [], numbers: [], messages: [] };
    }
    const payload = raw as OnlineSimFreeListResponse;
    const nowIso = new Date().toISOString();

    const countries: NormalizedCountry[] = [];
    const seenIso = new Set<string>();
    const countryMetaByCalling = new Map<string, NormalizedCountry>();

    if (Array.isArray(payload.countries)) {
      for (const c of payload.countries) {
        if (c.country === undefined && !c.country_original && !c.country_text) continue;
        const meta = resolveCountryMeta(
          c.country_original || c.country_text || String(c.country),
          c.country,
          c.country_text
        );
        const normalized: NormalizedCountry = {
          isoCode: meta.isoCode,
          name: meta.displayName,
          callingCode: meta.callingCode,
          flag: meta.flag,
          providerCountryCode: String(c.country ?? meta.callingCode.replace(/^\+/, '')),
        };
        if (c.country !== undefined) {
          countryMetaByCalling.set(String(c.country), normalized);
        }
        if (!seenIso.has(normalized.isoCode)) {
          seenIso.add(normalized.isoCode);
          countries.push(normalized);
        }
      }
    }

    const numbers: NormalizedPhoneNumber[] = [];
    const rawNumbersList: Array<[string, OnlineSimNumberRaw]> = [];
    if (payload.numbers && !Array.isArray(payload.numbers) && typeof payload.numbers === 'object') {
      for (const [k, v] of Object.entries(payload.numbers)) {
        if (v && typeof v === 'object') rawNumbersList.push([k, v]);
      }
    } else if (Array.isArray(payload.numbers)) {
      for (const item of payload.numbers) {
        if (item && typeof item === 'object') {
          rawNumbersList.push([String(item.full_number ?? ''), item]);
        }
      }
    }

    for (const [localKey, item] of rawNumbersList) {
      const callingKey = item.country !== undefined ? String(item.country) : '';
      const mappedCountry = countryMetaByCalling.get(callingKey);
      const fallbackMeta = resolveCountryMeta(
        item.country_original || mappedCountry?.name || 'unknown',
        item.country
      );

      const callingCode = mappedCountry?.callingCode ?? fallbackMeta.callingCode;
      const e164 = normalizeE164(item.full_number || localKey, callingCode);
      if (!e164) continue;

      const ccDigits = callingCode.replace(/\D/g, '');
      const rawLocal = localKey.replace(/\D/g, '') || e164.replace(/^\+/, '').slice(ccDigits.length);

      numbers.push({
        number: formatReadablePhone(e164, callingCode),
        rawLocalNumber: rawLocal,
        maskedNumber: maskPhoneNumber(e164, callingCode),
        countryIsoCode: mappedCountry?.isoCode ?? fallbackMeta.isoCode,
        countryName: mappedCountry?.name ?? fallbackMeta.displayName,
        callingCode,
        flag: mappedCountry?.flag ?? fallbackMeta.flag,
        status: item.is_archive ? 'archived' : 'active',
        lastSeenAt: nowIso,
      });
    }

    const messages: NormalizedMessage[] = [];
    const rawMessages = payload.messages?.data;
    if (Array.isArray(rawMessages)) {
      for (const m of rawMessages) {
        const text = typeof m.text === 'string' ? m.text.trim() : '';
        if (!text) continue;

        const sender =
          typeof m.in_number === 'string' && m.in_number.trim()
            ? m.in_number.trim()
            : 'Service';
        const receivedAt =
          typeof m.created_at === 'string' && !Number.isNaN(Date.parse(m.created_at))
            ? new Date(m.created_at).toISOString()
            : nowIso;
        const providerMessageId = m.id !== undefined && m.id !== null ? String(m.id) : null;
        const verificationCode = extractVerificationCode(text, m.code);

        messages.push({
          providerMessageId,
          sender,
          content: text,
          verificationCode,
          receivedAt,
          contentHash: computeMessageHash(providerMessageId, sender, text, receivedAt),
          sourceName: this.name,
        });
      }
    }

    return { countries, numbers, messages };
  }

  async getCountries(): Promise<NormalizedCountry[]> {
    const raw = await this.fetchEndpoint({});
    return this.normalizeResponse(raw).countries;
  }

  async getNumbers(countryCode: string): Promise<NormalizedPhoneNumber[]> {
    const cleanCode = countryCode.replace(/^\+/, '');
    const raw = await this.fetchEndpoint({ country: cleanCode });
    return this.normalizeResponse(raw).numbers;
  }

  async getMessages(number: string, countryCode?: string): Promise<NormalizedMessage[]> {
    const cleanNum = number.replace(/\D/g, '');
    const params: Record<string, string> = {
      number: cleanNum,
      page: '1',
      count: '50',
    };
    if (countryCode) {
      params.country = countryCode.replace(/^\+/, '');
    }
    const raw = await this.fetchEndpoint(params);

    // Ensure returned messages actually belong to the requested number (OnlineSim falls back to default if unknown)
    const returnedNum = raw.messages?.number ? String(raw.messages.number).replace(/\D/g, '') : '';
    if (returnedNum && cleanNum && !cleanNum.endsWith(returnedNum) && returnedNum !== cleanNum) {
      return [];
    }

    return this.normalizeResponse(raw).messages;
  }

  async getStatus(): Promise<ProviderHealthStatus> {
    const checkedAt = new Date().toISOString();
    try {
      const raw = await this.fetchEndpoint({});
      const normalized = this.normalizeResponse(raw);
      return {
        slug: this.slug,
        name: this.name,
        website: this.website,
        available: true,
        authorized: true,
        status: normalized.countries.length > 0 ? 'operational' : 'degraded',
        reason:
          normalized.countries.length > 0
            ? 'Public GET /api/getFreeList endpoint reachable without authentication.'
            : 'Endpoint reachable but returned zero countries.',
        checkedAt,
      };
    } catch (err) {
      return {
        slug: this.slug,
        name: this.name,
        website: this.website,
        available: false,
        authorized: true,
        status: 'unavailable',
        reason: err instanceof Error ? err.message : 'Unable to reach OnlineSim API',
        checkedAt,
      };
    }
  }
}
