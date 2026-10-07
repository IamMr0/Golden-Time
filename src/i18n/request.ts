import { locale as rootLocale } from 'next/root-params';
import { getRequestConfig } from 'next-intl/server';
import { isLocale, routing } from './routing';

// The locale comes from the `[locale]` root param, so translations never read
// request headers and pages can still prerender with Cache Components.
export default getRequestConfig(async ({ locale: override }) => {
  const candidate = override ?? (await rootLocale());
  const locale = isLocale(candidate) ? candidate : routing.defaultLocale;
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    // Server-rendered dates use explicit zones from user settings; this is only a fallback.
    timeZone: 'Asia/Ho_Chi_Minh',
  };
});
