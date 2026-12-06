import { computeMessageHash, formatReadablePhone, maskPhoneNumber } from '../utils/phone.ts';
import type { CountryRecord, MessageRecord, PhoneNumberRecord, ProviderRecord } from '../types/models.ts';

export const DEMO_PROVIDER_SEED: Omit<ProviderRecord, 'createdAt' | 'updatedAt'> = {
  id: 'prov_demo',
  name: 'SMS HUB Demo Sandbox',
  slug: 'demo',
  website: 'https://smshub.local/demo',
  enabled: true,
  status: 'operational',
  statusReason: 'Local fictional sample sandbox enabled by default for zero-configuration testing.',
  lastSyncAt: null,
  lastError: null,
  isDemo: true,
};

export interface DemoFixture {
  countries: CountryRecord[];
  numbers: PhoneNumberRecord[];
  messages: MessageRecord[];
}

export function buildDemoFixtures(): DemoFixture {
  const now = Date.now();
  const iso = (offsetMs: number) => new Date(now - offsetMs).toISOString();

  const countries: CountryRecord[] = [
    { id: 'cty_demo_us', name: 'United States', isoCode: 'US', callingCode: '+1', flag: '🇺🇸', createdAt: iso(86400_000) },
    { id: 'cty_demo_gb', name: 'United Kingdom', isoCode: 'GB', callingCode: '+44', flag: '🇬🇧', createdAt: iso(86400_000) },
    { id: 'cty_demo_de', name: 'Germany', isoCode: 'DE', callingCode: '+49', flag: '🇩🇪', createdAt: iso(86400_000) },
    { id: 'cty_demo_fr', name: 'France', isoCode: 'FR', callingCode: '+33', flag: '🇫🇷', createdAt: iso(86400_000) },
    { id: 'cty_demo_ca', name: 'Canada', isoCode: 'CA', callingCode: '+1', flag: '🇨🇦', createdAt: iso(86400_000) },
    { id: 'cty_demo_nl', name: 'Netherlands', isoCode: 'NL', callingCode: '+31', flag: '🇳🇱', createdAt: iso(86400_000) },
  ];

  // Official reserved drama/documentation fictional ranges (NANPA 555-01xx, Ofcom 07700 900xxx, BNetzA 030 901820xx, ARCEP 06 39 98 xx xx, NL 06 5550xxxx)
  const rawNums = [
    { id: 'num_demo_1', countryId: 'cty_demo_us', cc: '+1', e164: '+15550100192', local: '5550100192', offset: 90_000 },
    { id: 'num_demo_2', countryId: 'cty_demo_us', cc: '+1', e164: '+15550199481', local: '5550199481', offset: 320_000 },
    { id: 'num_demo_3', countryId: 'cty_demo_gb', cc: '+44', e164: '+447700900412', local: '7700900412', offset: 180_000 },
    { id: 'num_demo_4', countryId: 'cty_demo_gb', cc: '+44', e164: '+447700900875', local: '7700900875', offset: 540_000 },
    { id: 'num_demo_5', countryId: 'cty_demo_de', cc: '+49', e164: '+493090182011', local: '3090182011', offset: 410_000 },
    { id: 'num_demo_6', countryId: 'cty_demo_fr', cc: '+33', e164: '+33639980144', local: '639980144', offset: 720_000 },
    { id: 'num_demo_7', countryId: 'cty_demo_ca', cc: '+1', e164: '+15550147720', local: '5550147720', offset: 960_000 },
    { id: 'num_demo_8', countryId: 'cty_demo_nl', cc: '+31', e164: '+31655501204', local: '655501204', offset: 1_200_000 },
  ];

  const numbers: PhoneNumberRecord[] = rawNums.map((item) => ({
    id: item.id,
    providerId: 'prov_demo',
    countryId: item.countryId,
    number: formatReadablePhone(item.e164, item.cc),
    rawLocalNumber: item.local,
    maskedNumber: maskPhoneNumber(item.e164, item.cc),
    status: 'active',
    isDemo: true,
    lastSeenAt: iso(item.offset),
    createdAt: iso(86400_000),
    updatedAt: iso(item.offset),
  }));

  const sampleMessages = [
    {
      id: 'msg_demo_1',
      phoneNumberId: 'num_demo_1',
      sender: 'DEMO-AUTH',
      content: '[DEMO] Fictional verification code: 482910 for Acme Sandbox testing. Do not use for real accounts.',
      code: '482910',
      offset: 75_000,
    },
    {
      id: 'msg_demo_2',
      phoneNumberId: 'num_demo_1',
      sender: 'DEMO-PORTAL',
      content: '[DEMO] Fictional login confirmation token 719304 generated in SMS HUB Demo Mode.',
      code: '719304',
      offset: 280_000,
    },
    {
      id: 'msg_demo_3',
      phoneNumberId: 'num_demo_1',
      sender: 'DEMO-NOTICE',
      content: '[DEMO] Sample alert: Sandbox test webhook delivery confirmed at UTC.',
      code: null,
      offset: 640_000,
    },
    {
      id: 'msg_demo_4',
      phoneNumberId: 'num_demo_2',
      sender: 'DEMO-CLOUD',
      content: '[DEMO] Sample sandbox OTP is 305812. Fictional number +1 555-0199481 is reserved for documentation.',
      code: '305812',
      offset: 310_000,
    },
    {
      id: 'msg_demo_5',
      phoneNumberId: 'num_demo_3',
      sender: 'DEMO-UK-SVC',
      content: '[DEMO] Fictional verification PIN: 928401. Public demo inbox message.',
      code: '928401',
      offset: 170_000,
    },
    {
      id: 'msg_demo_6',
      phoneNumberId: 'num_demo_3',
      sender: 'DEMO-PAY-TEST',
      content: '[DEMO] One-time sandbox passkey 640219 for QA checkout simulation.',
      code: '640219',
      offset: 480_000,
    },
    {
      id: 'msg_demo_7',
      phoneNumberId: 'num_demo_4',
      sender: 'DEMO-DEVHUB',
      content: '[DEMO] Use code 883410 to complete fictional API sandbox verification.',
      code: '883410',
      offset: 530_000,
    },
    {
      id: 'msg_demo_8',
      phoneNumberId: 'num_demo_5',
      sender: 'DEMO-DE-DEV',
      content: '[DEMO] Ihr fiktiver Testcode lautet 664219 (SMS HUB Demo Modus).',
      code: '664219',
      offset: 400_000,
    },
    {
      id: 'msg_demo_9',
      phoneNumberId: 'num_demo_6',
      sender: 'DEMO-FR-LAB',
      content: '[DEMO] Code fictif de démonstration : 517380. Boîte publique de test.',
      code: '517380',
      offset: 700_000,
    },
    {
      id: 'msg_demo_10',
      phoneNumberId: 'num_demo_7',
      sender: 'DEMO-CA-QA',
      content: '[DEMO] Fictional Canadian test OTP: 294817 (not a live carrier message).',
      code: '294817',
      offset: 940_000,
    },
    {
      id: 'msg_demo_11',
      phoneNumberId: 'num_demo_8',
      sender: 'DEMO-NL-APP',
      content: '[DEMO] Uw fictieve verificatiecode is 771905 voor testdoeleinden.',
      code: '771905',
      offset: 1_180_000,
    },
  ];

  const messages: MessageRecord[] = sampleMessages.map((m) => {
    const receivedAt = iso(m.offset);
    return {
      id: m.id,
      phoneNumberId: m.phoneNumberId,
      providerMessageId: m.id,
      sender: m.sender,
      content: m.content,
      verificationCode: m.code,
      receivedAt,
      contentHash: computeMessageHash(m.id, m.sender, m.content, receivedAt),
      sourceName: 'SMS HUB Demo Sandbox (DEMO)',
      isDemo: true,
      createdAt: receivedAt,
    };
  });

  return { countries, numbers, messages };
}
