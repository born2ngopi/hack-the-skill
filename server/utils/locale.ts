import { getCookie, getQuery, type H3Event } from 'h3'
import { normalizeLocale, type Locale } from '../../shared/i18n'

export const LOCALE_COOKIE_NAME = 'hts-locale'

export function resolveEventLocale(event: H3Event): Locale {
  const query = getQuery(event)
  if (typeof query.lang === 'string' && query.lang.trim()) {
    return normalizeLocale(query.lang)
  }
  const cookieVal = getCookie(event, LOCALE_COOKIE_NAME)
  return normalizeLocale(cookieVal)
}
