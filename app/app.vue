<script setup lang="ts">
import type { LabsIndexResponse } from '../shared/apiTypes'

const { data: overview, refresh: refreshOverview } = useFetch<LabsIndexResponse>('/api/labs', {
  key: 'labs-overview',
})

provide('refreshOverview', refreshOverview)
</script>

<template>
  <div class="shell">
    <a href="#main-content" class="skip-link">Skip to main content</a>
    <header class="site-header">
      <div class="header-inner">
        <NuxtLink to="/" class="wordmark">
          <span>Hack The Skill</span>
          <span class="wordmark-tag">127.0.0.1</span>
        </NuxtLink>
        <nav class="header-nav" aria-label="Primary">
          <NuxtLink to="/" class="nav-link">Workbench</NuxtLink>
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
        <span>Local single-user cybersecurity lab workbench (Docker Compose on 127.0.0.1:18000-18999).</span>
        <span class="mono">data/progress.csv</span>
      </div>
    </footer>
  </div>
</template>
