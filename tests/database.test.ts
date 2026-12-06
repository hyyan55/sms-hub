import { describe, expect, it } from 'vitest';
import { DatabaseRepository } from '../server/src/database/repository.ts';
import { computeMessageHash } from '../server/src/utils/phone.ts';

describe('DatabaseRepository', () => {
  it('prevents duplicate messages via contentHash and providerMessageId', () => {
    const repo = new DatabaseRepository({ persistPath: null });
    const country = repo.upsertCountry({
      name: 'United Kingdom',
      isoCode: 'GB',
      callingCode: '+44',
      flag: '🇬🇧',
    });
    const prov = repo.getProviderBySlug('onlinesim')!;
    const { record: phone } = repo.upsertPhoneNumber({
      providerId: prov.id,
      countryId: country.id,
      number: '+44 7402 028 471',
      rawLocalNumber: '7402028471',
      maskedNumber: '+44 740 *** 471',
      status: 'active',
      isDemo: false,
    });

    const receivedAt = new Date().toISOString();
    const hash = computeMessageHash('ext_1', 'Verify', 'Code 123456', receivedAt);

    const firstInsert = repo.upsertMessages(phone.id, [
      {
        providerMessageId: 'ext_1',
        sender: 'Verify',
        content: 'Code 123456',
        verificationCode: '123456',
        receivedAt,
        contentHash: hash,
        sourceName: 'OnlineSim',
        isDemo: false,
      },
      {
        providerMessageId: 'ext_1',
        sender: 'Verify',
        content: 'Code 123456',
        verificationCode: '123456',
        receivedAt,
        contentHash: hash,
        sourceName: 'OnlineSim',
        isDemo: false,
      },
    ]);

    expect(firstInsert).toBe(1);
    expect(repo.listMessagesForNumber(phone.id).items).toHaveLength(1);
  });

  it('cascades deletion from phone number to messages and removal requests', () => {
    const repo = new DatabaseRepository({ persistPath: null });
    const country = repo.upsertCountry({
      name: 'Germany',
      isoCode: 'DE',
      callingCode: '+49',
      flag: '🇩🇪',
    });
    const prov = repo.getProviderBySlug('onlinesim')!;
    const { record: phone } = repo.upsertPhoneNumber({
      providerId: prov.id,
      countryId: country.id,
      number: '+49 151 2345678',
      rawLocalNumber: '1512345678',
      maskedNumber: '+49 151 *** 678',
      status: 'active',
      isDemo: false,
    });

    const ts = new Date().toISOString();
    repo.upsertMessages(phone.id, [
      {
        providerMessageId: 'm1',
        sender: 'Test',
        content: 'Test 999888',
        verificationCode: '999888',
        receivedAt: ts,
        contentHash: computeMessageHash('m1', 'Test', 'Test 999888', ts),
        sourceName: 'OnlineSim',
        isDemo: false,
      },
    ]);
    const msg = repo.listMessagesForNumber(phone.id).items[0];
    repo.createRemovalRequest(msg.id, 'Contains sensitive data');

    expect(repo.deletePhoneNumber(phone.id)).toBe(true);
    expect(repo.listMessagesForNumber(phone.id).items).toHaveLength(0);
    expect(repo.listRemovalRequests()).toHaveLength(0);
  });

  it('cleans up expired non-demo messages based on retention window', () => {
    const repo = new DatabaseRepository({ persistPath: null });
    const country = repo.upsertCountry({
      name: 'France',
      isoCode: 'FR',
      callingCode: '+33',
      flag: '🇫🇷',
    });
    const prov = repo.getProviderBySlug('onlinesim')!;
    const { record: phone } = repo.upsertPhoneNumber({
      providerId: prov.id,
      countryId: country.id,
      number: '+33 612 345 678',
      rawLocalNumber: '612345678',
      maskedNumber: '+33 612 *** 678',
      status: 'active',
      isDemo: false,
    });

    const oldDate = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const freshDate = new Date().toISOString();

    repo.upsertMessages(phone.id, [
      {
        providerMessageId: 'old_1',
        sender: 'OldSvc',
        content: 'Old code 111222',
        verificationCode: '111222',
        receivedAt: oldDate,
        contentHash: computeMessageHash('old_1', 'OldSvc', 'Old code 111222', oldDate),
        sourceName: 'OnlineSim',
        isDemo: false,
      },
      {
        providerMessageId: 'new_1',
        sender: 'NewSvc',
        content: 'New code 333444',
        verificationCode: '333444',
        receivedAt: freshDate,
        contentHash: computeMessageHash('new_1', 'NewSvc', 'New code 333444', freshDate),
        sourceName: 'OnlineSim',
        isDemo: false,
      },
    ]);

    const removed = repo.cleanupExpiredMessages(14);
    expect(removed).toBe(1);
    const remaining = repo.listMessagesForNumber(phone.id).items;
    expect(remaining).toHaveLength(1);
    expect(remaining[0].sender).toBe('NewSvc');
  });
});
