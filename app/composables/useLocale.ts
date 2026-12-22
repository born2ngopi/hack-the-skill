import type { ApiErrorData, RuntimeState } from '../../shared/apiTypes'
import {
  DOMAIN_LABELS_I18N,
  HINT_TIER_LABELS_I18N,
  PROGRESS_STATUS_LABELS_I18N,
  RUNTIME_STATE_LABELS_I18N,
  formatApiError,
  normalizeLocale,
  translateUi,
  type Locale,
  type UiMessageKey,
} from '../../shared/i18n'
import type { LabDomain, LabHint, ProgressStatus } from '../../shared/labContract'

export function useLocale() {
  const cookie = useCookie<string>('hts-locale', {
    default: () => 'en',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  })

  const locale = computed<Locale>(() => normalizeLocale(cookie.value))

  function setLocale(next: Locale) {
    cookie.value = normalizeLocale(next)
  }

  function t(key: UiMessageKey, params?: Record<string, string | number>): string {
    return translateUi(locale.value, key, params)
  }

  function domainLabel(domain: LabDomain): string {
    return DOMAIN_LABELS_I18N[locale.value][domain] ?? DOMAIN_LABELS_I18N.en[domain]
  }

  function statusLabel(status: ProgressStatus): string {
    return PROGRESS_STATUS_LABELS_I18N[locale.value][status] ?? PROGRESS_STATUS_LABELS_I18N.en[status]
  }

  function runtimeLabel(state: RuntimeState): string {
    return RUNTIME_STATE_LABELS_I18N[locale.value][state] ?? RUNTIME_STATE_LABELS_I18N.en[state]
  }

  function hintTierLabel(label: LabHint['label']): string {
    return HINT_TIER_LABELS_I18N[locale.value][label] ?? HINT_TIER_LABELS_I18N.en[label]
  }

  function localizeError(err: ApiErrorData | null | undefined): ApiErrorData | null {
    if (!err) return null
    return formatApiError(err, locale.value)
  }

  return {
    locale,
    setLocale,
    t,
    domainLabel,
    statusLabel,
    runtimeLabel,
    hintTierLabel,
    localizeError,
  }
}
