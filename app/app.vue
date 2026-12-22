<script setup lang="ts">
import type { LabsIndexResponse } from '../shared/apiTypes'

const { locale, setLocale, t } = useLocale()

useHead(() => ({
  htmlAttrs: {
    lang: locale.value,
  },
  title: t('meta.title'),
  meta: [
    {
      name: 'description',
      content: t('meta.description'),
    },
  ],
}))

const { data: overview, refresh: refreshOverview } = useFetch<LabsIndexResponse>('/api/labs', {
  key: 'labs-overview',
  query: { lang: locale },
})

provide('refreshOverview', refreshOverview)
</script>

<template>
  <div class="shell">
    <a href="#main-content" class="skip-link">{{ t('header.skipToMain') }}</a>
    <header class="site-header">
      <div class="header-inner">
        <NuxtLink to="/" class="wordmark">
          <span>Hack The Skill</span>
          <span class="wordmark-tag">127.0.0.1</span>
        </NuxtLink>
        <nav class="header-nav" :aria-label="t('header.primaryNavAria')">
          <NuxtLink to="/" class="nav-link">{{ t('header.workbench') }}</NuxtLink>
          <div class="lang-switch" role="group" :aria-label="t('header.languageGroup')">
            <button
              type="button"
              :class="['lang-btn', 'mono', { 'lang-btn-active': locale === 'en' }]"
              :aria-pressed="locale === 'en'"
              :aria-label="t('header.langEnAria')"
              @click="setLocale('en')"
            >
              EN
            </button>
            <button
              type="button"
              :class="['lang-btn', 'mono', { 'lang-btn-active': locale === 'id' }]"
              :aria-pressed="locale === 'id'"
              :aria-label="t('header.langIdAria')"
              @click="setLocale('id')"
            >
              ID
            </button>
          </div>
        </nav>
      </div>
    </header>

    <ActiveLabBar
      v-if="overview?.activeLab"
      :active-lab="overview.activeLab"
      @stopped="refreshOverview()"
    />

    <main id="main-content" class="main-container">
      <NuxtPage />
    </main>

    <footer class="site-footer">
      <div class="footer-inner">
        <span>{{ t('footer.summary') }}</span>
        <span class="mono">data/progress.csv</span>
      </div>
    </footer>
  </div>
</template>
