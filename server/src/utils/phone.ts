import crypto from 'crypto';

interface CountryMeta {
  isoCode: string;
  callingCode: string;
  flag: string;
  displayName: string;
}

const COUNTRY_LOOKUP: Record<string, CountryMeta> = {
  united_kingdom: { isoCode: 'GB', callingCode: '+44', flag: '🇬🇧', displayName: 'United Kingdom' },
  britain: { isoCode: 'GB', callingCode: '+44', flag: '🇬🇧', displayName: 'United Kingdom' },
  usa: { isoCode: 'US', callingCode: '+1', flag: '🇺🇸', displayName: 'United States' },
  netherlands: { isoCode: 'NL', callingCode: '+31', flag: '🇳🇱', displayName: 'Netherlands' },
  france: { isoCode: 'FR', callingCode: '+33', flag: '🇫🇷', displayName: 'France' },
  spain: { isoCode: 'ES', callingCode: '+34', flag: '🇪🇸', displayName: 'Spain' },
  italy: { isoCode: 'IT', callingCode: '+39', flag: '🇮🇹', displayName: 'Italy' },
  austria: { isoCode: 'AT', callingCode: '+43', flag: '🇦🇹', displayName: 'Austria' },
  germany: { isoCode: 'DE', callingCode: '+49', flag: '🇩🇪', displayName: 'Germany' },
  colombia: { isoCode: 'CO', callingCode: '+57', flag: '🇨🇴', displayName: 'Colombia' },
  ireland: { isoCode: 'IE', callingCode: '+353', flag: '🇮🇪', displayName: 'Ireland' },
  cyprus: { isoCode: 'CY', callingCode: '+357', flag: '🇨🇾', displayName: 'Cyprus' },
  moldova: { isoCode: 'MD', callingCode: '+373', flag: '🇲🇩', displayName: 'Moldova' },
  croatia: { isoCode: 'HR', callingCode: '+385', flag: '🇭🇷', displayName: 'Croatia' },
  hongkong: { isoCode: 'HK', callingCode: '+852', flag: '🇭🇰', displayName: 'Hong Kong' },
  sweden: { isoCode: 'SE', callingCode: '+46', flag: '🇸🇪', displayName: 'Sweden' },
  poland: { isoCode: 'PL', callingCode: '+48', flag: '🇵🇱', displayName: 'Poland' },
  portugal: { isoCode: 'PT', callingCode: '+351', flag: '🇵🇹', displayName: 'Portugal' },
  canada: { isoCode: 'CA', callingCode: '+1', flag: '🇨🇦', displayName: 'Canada' },
  belgium: { isoCode: 'BE', callingCode: '+32', flag: '🇧🇪', displayName: 'Belgium' },
  denmark: { isoCode: 'DK', callingCode: '+45', flag: '🇩🇰', displayName: 'Denmark' },
  finland: { isoCode: 'FI', callingCode: '+358', flag: '🇫🇮', displayName: 'Finland' },
  norway: { isoCode: 'NO', callingCode: '+47', flag: '🇳🇴', displayName: 'Norway' },
  switzerland: { isoCode: 'CH', callingCode: '+41', flag: '🇨🇭', displayName: 'Switzerland' },
  romania: { isoCode: 'RO', callingCode: '+40', flag: '🇷🇴', displayName: 'Romania' },
  latvia: { isoCode: 'LV', callingCode: '+371', flag: '🇱🇻', displayName: 'Latvia' },
  estonia: { isoCode: 'EE', callingCode: '+372', flag: '🇪🇪', displayName: 'Estonia' },
  lithuania: { isoCode: 'LT', callingCode: '+370', flag: '🇱🇹', displayName: 'Lithuania' },
};

export function resolveCountryMeta(
  slugOrName: string,
  callingCodeNum?: number | string,
  fallbackName?: string
): CountryMeta {
  const key = slugOrName.toLowerCase().replace(/[^a-z_]/g, '');
  if (COUNTRY_LOOKUP[key]) {
    return COUNTRY_LOOKUP[key];
  }
  const codeStr = callingCodeNum ? `+${String(callingCodeNum).replace(/^\+/, '')}` : '+00';
  const cleanName = fallbackName || slugOrName.replace(/_/g, ' ');
  const isoGuess = cleanName.slice(0, 2).toUpperCase() || 'XX';
  return {
    isoCode: isoGuess,
    callingCode: codeStr,
    flag: '🌐',
    displayName: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
  };
}

export function normalizeE164(fullNumber: string, callingCode?: string): string {
  const digits = fullNumber.replace(/\D/g, '');
  if (!digits) return '';
  const ccDigits = callingCode ? callingCode.replace(/\D/g, '') : '';
  if (ccDigits && !digits.startsWith(ccDigits)) {
    return `+${ccDigits}${digits}`;
  }
  return `+${digits}`;
}

export function formatReadablePhone(e164: string, callingCode?: string): string {
  const digits = e164.replace(/\D/g, '');
  const cc = callingCode ? callingCode.replace(/\D/g, '') : '';
  if (cc && digits.startsWith(cc)) {
    const local = digits.slice(cc.length);
    const grouped = local.replace(/(\d{3})(?=\d{2,})/g, '$1 ');
    return `+${cc} ${grouped}`.trim();
  }
  return `+${digits}`;
}

export function maskPhoneNumber(e164: string, callingCode?: string): string {
  const digits = e164.replace(/\D/g, '');
  const cc = callingCode ? callingCode.replace(/\D/g, '') : '';
  const local = cc && digits.startsWith(cc) ? digits.slice(cc.length) : digits;
  const prefix = cc ? `+${cc} ` : '+';

  if (local.length <= 4) {
    return `${prefix}${'*'.repeat(Math.max(2, local.length - 1))}${local.slice(-1)}`;
  }
  const visibleStart = local.slice(0, Math.min(3, Math.floor(local.length / 3)));
  const visibleEnd = local.slice(-3);
  const maskedMid = '***';
  return `${prefix}${visibleStart} ${maskedMid} ${visibleEnd}`;
}

export function extractVerificationCode(content: string, providerCode?: string | null): string | null {
  if (providerCode && providerCode !== '-' && /^[A-Za-z0-9-]{4,12}$/.test(providerCode.trim())) {
    return providerCode.trim();
  }
  if (!content) return null;

  const explicitPatterns = [
    /(?:code|otp|pin|passcode|verification|código|код|kennwort|verifizierung)[^0-9A-Za-z]{0,16}(\d{4,8})\b/i,
    /\bG-(\d{6})\b/,
    /^#\s*(\d{4,8})\b/,
    /\b(\d{3}-\d{3})\b/,
    /\b(\d{4,8})\s+(?:is your|es tu|ist ihr|est votre)/i,
  ];

  for (const pattern of explicitPatterns) {
    const match = content.match(pattern);
    if (match?.[1]) {
      return match[1];
    }
  }

  const standalone = content.match(/\b(\d{5,8})\b/);
  if (standalone?.[1] && !/^202[0-9]$/.test(standalone[1])) {
    return standalone[1];
  }
  return null;
}

export function computeMessageHash(
  providerMessageId: string | null,
  sender: string,
  content: string,
  receivedAt: string
): string {
  const base = providerMessageId
    ? `id:${providerMessageId}|${sender}|${content}`
    : `body:${sender}|${content}|${receivedAt}`;
  return crypto.createHash('sha256').update(base).digest('hex');
}
