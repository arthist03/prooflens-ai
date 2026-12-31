export const COOKIE_CONSENT_NAME = 'prooflens_cookie_consent';
export const TOUR_DISMISSED_COOKIE_NAME = 'prooflens_tour_dismissed';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export type CookieConsentStatus = 'accepted' | 'unset';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const pairs = document.cookie ? document.cookie.split(';') : [];
  const prefix = `${name}=`;
  for (const part of pairs) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length));
      } catch {
        return trimmed.slice(prefix.length);
      }
    }
  }
  return null;
}

function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === 'undefined') return;
  const secureAttr =
    typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${secureAttr}`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}

export function getCookieConsentStatus(): CookieConsentStatus {
  return readCookie(COOKIE_CONSENT_NAME) === 'accepted' ? 'accepted' : 'unset';
}

export function acceptEssentialCookies(): void {
  writeCookie(COOKIE_CONSENT_NAME, 'accepted', ONE_YEAR_SECONDS);
  writeCookie(TOUR_DISMISSED_COOKIE_NAME, 'true', ONE_YEAR_SECONDS);
}

export function declineEssentialCookies(): void {
  deleteCookie(COOKIE_CONSENT_NAME);
  deleteCookie(TOUR_DISMISSED_COOKIE_NAME);
}

export function markTourDismissedIfConsented(): void {
  if (getCookieConsentStatus() === 'accepted') {
    writeCookie(TOUR_DISMISSED_COOKIE_NAME, 'true', ONE_YEAR_SECONDS);
  }
}

export function isTourDismissedByCookie(): boolean {
  return (
    getCookieConsentStatus() === 'accepted' &&
    readCookie(TOUR_DISMISSED_COOKIE_NAME) === 'true'
  );
}

export function clearConsentCookies(): void {
  deleteCookie(COOKIE_CONSENT_NAME);
  deleteCookie(TOUR_DISMISSED_COOKIE_NAME);
}
