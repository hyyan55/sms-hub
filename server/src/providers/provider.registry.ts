import type { SmsProvider } from './provider.interface.ts';
import { OnlineSimProvider } from './onlinesim.provider.ts';
import { SmsRiverProvider } from './smsriver.provider.ts';

export class ProviderRegistry {
  private readonly providers = new Map<string, SmsProvider>();

  constructor(initialProviders?: SmsProvider[]) {
    const list = initialProviders ?? [new OnlineSimProvider(), new SmsRiverProvider()];
    for (const p of list) {
      this.register(p);
    }
  }

  register(provider: SmsProvider): void {
    this.providers.set(provider.slug, provider);
  }

  get(slug: string): SmsProvider | undefined {
    return this.providers.get(slug);
  }

  list(): SmsProvider[] {
    return Array.from(this.providers.values());
  }
}

export const providerRegistry = new ProviderRegistry();
