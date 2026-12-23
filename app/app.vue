<script setup lang="ts">
import type { LabsIndexResponse } from '../shared/apiTypes'

const route = useRoute()
const { theme, initTheme, toggleTheme } = useTheme()
const { locale, setLocale } = useLocale()

onMounted(() => {
  initTheme()
})

const { data: overview, refresh: refreshOverview } = useFetch<LabsIndexResponse>('/api/labs', {
  key: 'labs-overview',
  query: { lang: locale },
})

provide('refreshOverview', refreshOverview)

const solvedCount = computed(() => overview.value?.labs.filter((l) => l.status === 'solved').length ?? 0)
const totalCount = computed(() => overview.value?.labs.length ?? 0)
const isDashboard = computed(() => route.path === '/')
const isLabs = computed(() => route.path.startsWith('/labs'))
</script>

<template>
  <div class="shell">
    <a href="#main-content" class="skip-link">Skip to main content</a>
    <header class="site-header">
      <div class="header-inner">
        <div class="header-left">
          <NuxtLink to="/" class="wordmark" aria-label="Hack The Skill Home">
            <span class="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 28 28" width="26" height="26" fill="none">
                <rect x="2.5" y="2.5" width="23" height="23" rx="6" stroke="currentColor" stroke-width="2" />
                <path d="M9.5 7.5v13" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
                <path d="M9.5 8.5h9l-2.6 3.5 2.6 3.5h-9" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
              </svg>
            </span>
            <span class="wordmark-text">Hack The Skill</span>
          </NuxtLink>

          <nav class="header-nav" aria-label="Primary">
            <NuxtLink to="/" :class="['nav-link', { 'is-active': isDashboard }]">Dashboard</NuxtLink>
            <NuxtLink to="/labs" :class="['nav-link', { 'is-active': isLabs }]">Labs</NuxtLink>
          </nav>
        </div>

        <div class="header-right">
          <span v-if="totalCount > 0" class="progress-pill mono" title="Solved labs">
            <span class="progress-dot" aria-hidden="true" />
            {{ solvedCount }}/{{ totalCount }} Solved
          </span>

          <div class="locale-switch" role="group" aria-label="Language">
            <button
              type="button"
              :class="['locale-opt', { 'locale-opt-active': locale === 'en' }]"
              :aria-pressed="locale === 'en'"
              @click="setLocale('en')"
            >
              EN
            </button>
            <button
              type="button"
              :class="['locale-opt', { 'locale-opt-active': locale === 'id' }]"
              :aria-pressed="locale === 'id'"
              @click="setLocale('id')"
            >
              ID
            </button>
          </div>

          <button
            type="button"
            class="theme-btn"
            :aria-label="theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
            @click="toggleTheme"
          >
            <svg v-if="theme === 'dark'" viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="3.6" stroke="currentColor" stroke-width="1.7" />
              <path
                d="M10 2.5v2m0 11v2m7.5-7.5h-2m-11 0h-2m12.8-5.3-1.4 1.4M6.1 13.9l-1.4 1.4m10.6 0-1.4-1.4M6.1 6.1 4.7 4.7"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
              />
            </svg>
            <svg v-else viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
              <path
                d="M16.5 11.8A6.8 6.8 0 0 1 8.2 3.5a6.8 6.8 0 1 0 8.3 8.3Z"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linejoin="round"
              />
            </svg>
            <span class="theme-label">{{ theme === 'dark' ? 'Light' : 'Dark' }}</span>
          </button>
        </div>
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
        <span>Local single-user cybersecurity lab workbench (dynamic ports starting at 127.0.0.1:18000).</span>
        <span class="mono">data/progress.csv</span>
      </div>
    </footer>
  </div>
</template>
