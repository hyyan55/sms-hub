import { describe, expect, it } from 'vitest';
import { OnlineSimProvider } from '../server/src/providers/onlinesim.provider.ts';
import { ProviderRegistry } from '../server/src/providers/provider.registry.ts';
import { SmsRiverProvider } from '../server/src/providers/smsriver.provider.ts';
import { extractVerificationCode, maskPhoneNumber } from '../server/src/utils/phone.ts';

describe('Phone & OTP Utilities', () => {
  it('extracts verification codes accurately and ignores placeholder dashes', () => {
    expect(extractVerificationCode('Your code is 482910', '-')).toBe('482910');
    expect(extractVerificationCode('SIGNAL code: 168147. Do not share.', '168147')).toBe('168147');
    expect(extractVerificationCode('Welcome to our newsletter!', '-')).toBeNull();
  });

  it('masks middle digits of E.164 phone numbers', () => {
    const masked = maskPhoneNumber('+447402028471', '+44');
    expect(masked).toContain('+44');
    expect(masked).toContain('***');
    expect(masked).toContain('471');
  });
});

describe('Public SMS Provider Adapters', () => {
  it('normalizes valid OnlineSim getFreeList response', async () => {
    const mockPayload = {
      response: 1,
      countries: [
        { country: 44, country_text: 'Britain', country_original: 'united_kingdom' },
      ],
      numbers: {
        '7402028471': {
          country: 44,
          country_original: 'united_kingdom',
          full_number: '447402028471',
          is_archive: false,
        },
      },
      messages: {
        number: '7402028471',
        data: [
          {
            id: 99123,
            text: 'Your Nala verification code is: 604975.',
            in_number: 'Verify',
            created_at: '2026-12-06T12:38:02.000000Z',
            code: '604975',
          },
        ],
      },
    };

    const provider = new OnlineSimProvider({
      fetcher: async () =>
        new Response(JSON.stringify(mockPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    });

    const countries = await provider.getCountries();
    expect(countries).toHaveLength(1);
    expect(countries[0].isoCode).toBe('GB');

    const numbers = await provider.getNumbers('44');
    expect(numbers).toHaveLength(1);
    expect(numbers[0].status).toBe('active');
    expect(numbers[0].maskedNumber).toContain('***');

    const messages = await provider.getMessages('7402028471', '44');
    expect(messages).toHaveLength(1);
    expect(messages[0].verificationCode).toBe('604975');
    expect(messages[0].sourceName).toBe('OnlineSim');
  });

  it('handles OnlineSim downtime and invalid payloads gracefully', async () => {
    const failingProvider = new OnlineSimProvider({
      fetcher: async () => new Response('Rate limited', { status: 429 }),
    });

    const status = await failingProvider.getStatus();
    expect(status.available).toBe(false);
    expect(status.status).toBe('unavailable');
    expect(status.reason).toContain('429');
  });

  it('keeps SMSRiver disabled/unavailable with explicit explanation and no scraping', async () => {
    const smsRiver = new SmsRiverProvider();
    const status = await smsRiver.getStatus();
    expect(smsRiver.authorized).toBe(false);
    expect(status.available).toBe(false);
    expect(status.status).toBe('unavailable');
    expect(status.reason.toLowerCase()).toContain('official');
    expect(await smsRiver.getCountries()).toEqual([]);
  });

  it('registers OnlineSim and SMSRiver in ProviderRegistry', () => {
    const registry = new ProviderRegistry();
    expect(registry.get('onlinesim')).toBeDefined();
    expect(registry.get('smsriver')).toBeDefined();
    expect(registry.list()).toHaveLength(2);
  });
});
