<script setup lang="ts">
import type { LabDetailResponse, LabStatusResponse } from '../../../shared/apiTypes'

const route = useRoute()
const labId = computed(() => String(route.params.id || ''))
const refreshOverview = inject<() => Promise<void>>('refreshOverview')
const { locale, t, domainLabel, statusLabel } = useLocale()

const { data: lab, pending, error, refresh } = await useFetch<LabDetailResponse>(() => `/api/labs/${labId.value}`, {
  query: { lang: locale },
  watch: [labId],
})

let pollTimer: ReturnType<typeof setInterval> | null = null

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

async function pollStatusOnce() {
  if (!lab.value) return
  try {
    const status = await $fetch<LabStatusResponse>(`/api/labs/${labId.value}/status`)
    lab.value = {
      ...lab.value,
      runtime_state: status.state,
      runtime_error: status.error,
      logs: status.logs,
    }
    if (status.state !== 'starting' && status.state !== 'stopping' && status.state !== 'building') {
      stopPolling()
      await refresh()
      await refreshOverview?.()
    }
  } catch {
    stopPolling()
  }
}

function startPolling() {
  stopPolling()
  pollTimer = setInterval(pollStatusOnce, 1200)
  void pollStatusOnce()
}

watch(
  () => lab.value?.runtime_state,
  (state) => {
    if (state === 'starting' || state === 'stopping' || state === 'building') {
      if (!pollTimer) startPolling()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  stopPolling()
})

async function onActionStarted() {
  await refresh()
  startPolling()
  await refreshOverview?.()
}

async function onProgressChanged() {
  await refresh()
  await refreshOverview?.()
}
</script>

<template>
  <div class="detail-page">
    <div class="back-row">
      <NuxtLink to="/labs" class="back-link">{{ t('detail.backToWorkbench') }}</NuxtLink>
    </div>

    <div v-if="error" class="alert alert-error" role="alert">
      {{ t('detail.loadFailed') }} {{ error.message }}
    </div>

    <div v-else-if="pending && !lab" class="panel">
      <p class="muted">{{ t('detail.loading') }}</p>
    </div>

    <template v-else-if="lab">
      <header class="lab-header">
        <div class="header-emblem">
          <DomainIcon :domain="lab.domain" :size="40" />
        </div>
        <div class="header-text">
          <div class="lab-badges">
            <span class="mono level-pill">{{ t('detail.levelBadge', { level: lab.level }) }}</span>
            <span class="muted">{{ domainLabel(lab.domain) }}</span>
            <span :class="['status-label', `status-${lab.status}`]">{{ statusLabel(lab.status).toUpperCase() }}</span>
          </div>
          <h1 class="lab-heading">{{ lab.title }}</h1>
        </div>
      </header>

      <div class="detail-grid">
        <div class="col-main">
          <section class="panel" aria-labelledby="briefing-heading">
            <h2 id="briefing-heading" class="panel-title">{{ t('detail.scenarioBriefing') }}</h2>
            <p class="briefing-text">{{ lab.summary }}</p>
            <h3 class="obj-heading">{{ t('detail.objectives') }}</h3>
            <ul class="obj-list">
              <li v-for="obj in lab.objectives" :key="obj">{{ obj }}</li>
            </ul>
          </section>

          <ToolReadinessCard :tools="lab.tools" />

          <DebriefNotesPanel
            :lab-id="lab.id"
            :debrief="lab.debrief"
            :initial-notes="lab.notes"
          />
        </div>

        <aside class="col-rail" :aria-label="t('detail.controlsAria')">
          <TargetControls
            :lab-id="lab.id"
            :state="lab.runtime_state"
            :error="lab.runtime_error"
            :logs="lab.logs"
            :targets="lab.targets"
            @action-started="onActionStarted"
          />

          <FlagSubmitForm
            :lab-id="lab.id"
            :status="lab.status"
            :attempts="lab.attempts"
            @submitted="onProgressChanged"
          />

          <HintLadder
            :lab-id="lab.id"
            :hints="lab.hints"
            :hints-used="lab.hints_used"
            :total-hints="lab.total_hints"
            :status="lab.status"
            @updated="onProgressChanged"
          />
        </aside>
      </div>
    </template>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.back-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--text-muted);
  text-decoration: none;
  font-weight: 500;
}

.back-link:hover {
  color: var(--accent-primary);
}

.lab-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.header-emblem {
  width: 60px;
  height: 60px;
  border-radius: var(--radius-md);
  background: var(--banner-bg);
  border: 1px solid var(--border-hairline);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.header-text {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
}

.lab-badges {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  font-size: 0.85rem;
}

.level-pill {
  color: var(--accent-primary);
  font-weight: 700;
}

.lab-heading {
  margin: 0;
  font-size: clamp(1.35rem, 2.5vw, 1.8rem);
  line-height: 1.2;
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.col-main,
.col-rail {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  min-width: 0;
}

.briefing-text {
  margin: 0 0 0.9rem;
}

.obj-heading {
  margin: 0 0 0.4rem;
  font-size: 0.88rem;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.obj-list {
  margin: 0;
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

@media (max-width: 900px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
