<script setup lang="ts">
import {
  DOMAIN_LABELS,
  LAB_DOMAINS,
  LAB_LEVELS,
  type LabDomain,
  type LabLevel,
  type ProgressStatus,
} from '../../../shared/labContract'
import type { LabsIndexResponse } from '../../../shared/apiTypes'

const PAGE_SIZE = 6
const route = useRoute()
const { locale } = useLocale()

const { data, pending, error, refresh } = await useFetch<LabsIndexResponse>('/api/labs', {
  key: 'labs-overview',
  query: { lang: locale },
})

function parseInitialDomain(): LabDomain | 'all' {
  const q = String(route.query.domain || '')
  return (LAB_DOMAINS as readonly string[]).includes(q) ? (q as LabDomain) : 'all'
}

function parseInitialLevel(): LabLevel | 'all' {
  const q = route.query.level
  if (q === undefined || q === null || q === '') return 'all'
  const n = Number(q)
  return (LAB_LEVELS as readonly number[]).includes(n) ? (n as LabLevel) : 'all'
}

const searchQuery = ref('')
const selectedDomain = ref<LabDomain | 'all'>(parseInitialDomain())
const selectedLevel = ref<LabLevel | 'all'>(parseInitialLevel())
const selectedStatus = ref<ProgressStatus | 'all'>('all')
const currentPage = ref(1)

const filteredLabs = computed(() => {
  const list = data.value?.labs ?? []
  const q = searchQuery.value.trim().toLowerCase()
  return list.filter((lab) => {
    if (selectedDomain.value !== 'all' && lab.domain !== selectedDomain.value) return false
    if (selectedLevel.value !== 'all' && lab.level !== selectedLevel.value) return false
    if (selectedStatus.value !== 'all' && lab.status !== selectedStatus.value) return false
    if (q) {
      const hay = `${lab.id} ${lab.title} ${lab.summary} ${DOMAIN_LABELS[lab.domain]}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredLabs.value.length / PAGE_SIZE)))

const paginatedLabs = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredLabs.value.slice(start, start + PAGE_SIZE)
})

const pageRangeLabel = computed(() => {
  const total = filteredLabs.value.length
  if (total === 0) return '0 labs'
  const start = (currentPage.value - 1) * PAGE_SIZE + 1
  const end = Math.min(currentPage.value * PAGE_SIZE, total)
  return `Showing ${start}-${end} of ${total} labs`
})

const hasActiveFilters = computed(
  () =>
    searchQuery.value.trim() !== '' ||
    selectedDomain.value !== 'all' ||
    selectedLevel.value !== 'all' ||
    selectedStatus.value !== 'all',
)

watch([searchQuery, selectedDomain, selectedLevel, selectedStatus], () => {
  currentPage.value = 1
})

watch(totalPages, (maxPage) => {
  if (currentPage.value > maxPage) {
    currentPage.value = maxPage
  }
})

function resetFilters() {
  searchQuery.value = ''
  selectedDomain.value = 'all'
  selectedLevel.value = 'all'
  selectedStatus.value = 'all'
  currentPage.value = 1
}

function goToPage(page: number) {
  if (page < 1 || page > totalPages.value) return
  currentPage.value = page
}
</script>

<template>
  <div class="library-page">
    <div class="lib-head">
      <div>
        <h1 class="lib-title">Labs Library</h1>
        <p class="muted lib-subtitle">
          Pre-validated local Docker targets organized by security domain and difficulty level.
        </p>
      </div>
      <button type="button" class="btn btn-sm" :disabled="pending" @click="refresh()">
        {{ pending ? 'Refreshing...' : 'Refresh Labs' }}
      </button>
    </div>

    <div v-if="data?.dockerError" class="alert alert-error" role="alert">
      <strong>Docker unavailable:</strong> {{ data.dockerError.message }}
      <div v-if="data.dockerError.hint" class="mono hint-line">{{ data.dockerError.hint }}</div>
    </div>

    <div v-if="error" class="alert alert-error" role="alert">
      Failed to load labs: {{ error.message }}
    </div>

    <div v-else-if="pending && !data" class="panel">
      <p class="muted">Loading labs library...</p>
    </div>

    <template v-else-if="data">
      <!-- Filter Bar -->
      <section class="panel filter-panel" aria-label="Filter labs">
        <div class="quick-tabs" role="group" aria-label="Status quick filters">
          <button
            type="button"
            :class="['tab-pill', { 'tab-pill-active': selectedStatus === 'all' }]"
            @click="selectedStatus = 'all'"
          >
            All ({{ data.labs.length }})
          </button>
          <button
            type="button"
            :class="['tab-pill', { 'tab-pill-active': selectedStatus === 'in_progress' }]"
            @click="selectedStatus = 'in_progress'"
          >
            In Progress
          </button>
          <button
            type="button"
            :class="['tab-pill', { 'tab-pill-active': selectedStatus === 'not_started' }]"
            @click="selectedStatus = 'not_started'"
          >
            Not Started
          </button>
          <button
            type="button"
            :class="['tab-pill', { 'tab-pill-active': selectedStatus === 'solved' }]"
            @click="selectedStatus = 'solved'"
          >
            Solved
          </button>
        </div>

        <div class="filter-controls">
          <label class="filter-field filter-search">
            <span class="filter-label">Search</span>
            <input
              v-model="searchQuery"
              type="search"
              class="input"
              placeholder="Filter by title, domain, or ID..."
            />
          </label>
          <label class="filter-field">
            <span class="filter-label">Domain</span>
            <select v-model="selectedDomain" class="select">
              <option value="all">All Domains</option>
              <option v-for="d in LAB_DOMAINS" :key="d" :value="d">{{ DOMAIN_LABELS[d] }}</option>
            </select>
          </label>
          <label class="filter-field filter-sm">
            <span class="filter-label">Level</span>
            <select v-model="selectedLevel" class="select">
              <option value="all">All Levels</option>
              <option v-for="lvl in LAB_LEVELS" :key="lvl" :value="lvl">Level {{ lvl }}</option>
            </select>
          </label>
          <div v-if="hasActiveFilters" class="filter-reset-wrap">
            <button type="button" class="btn btn-sm" @click="resetFilters">Reset Filters</button>
          </div>
        </div>
      </section>

      <div class="results-bar">
        <span class="results-count">{{ filteredLabs.length }} matching labs</span>
        <span class="muted mono results-range">{{ pageRangeLabel }}</span>
      </div>

      <div v-if="filteredLabs.length === 0" class="panel empty-state">
        <p class="muted">No labs match the current filters.</p>
        <button v-if="hasActiveFilters" type="button" class="btn btn-sm" @click="resetFilters">
          Reset Filters
        </button>
      </div>

      <template v-else>
        <div class="lab-grid">
          <LabCard v-for="lab in paginatedLabs" :key="lab.id" :lab="lab" />
        </div>

        <nav v-if="totalPages > 1" class="pagination" aria-label="Labs pagination">
          <button
            type="button"
            class="btn btn-sm"
            :disabled="currentPage <= 1"
            @click="goToPage(currentPage - 1)"
          >
            Previous
          </button>
          <div class="page-numbers">
            <button
              v-for="page in totalPages"
              :key="page"
              type="button"
              :class="['btn', 'btn-sm', 'page-btn', { 'btn-primary': page === currentPage }]"
              :aria-current="page === currentPage ? 'page' : undefined"
              @click="goToPage(page)"
            >
              {{ page }}
            </button>
          </div>
          <button
            type="button"
            class="btn btn-sm"
            :disabled="currentPage >= totalPages"
            @click="goToPage(currentPage + 1)"
          >
            Next
          </button>
        </nav>
      </template>
    </template>
  </div>
</template>

<style scoped>
.library-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.lib-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.lib-title {
  margin: 0;
  font-size: clamp(1.5rem, 2.8vw, 1.95rem);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.15;
}

.lib-subtitle {
  margin: 0.3rem 0 0;
  font-size: 0.94rem;
}

.hint-line {
  margin-top: 0.35rem;
  font-size: 0.83rem;
}

.filter-panel {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.quick-tabs {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.tab-pill {
  min-height: 38px;
  padding: 0.35rem 0.85rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hairline);
  background: var(--bg-inset);
  color: var(--text-muted);
  font-family: var(--font-sans);
  font-size: 0.84rem;
  font-weight: 600;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.tab-pill:hover {
  color: var(--text-primary);
  border-color: var(--border-strong);
}

.tab-pill-active {
  background: var(--accent-soft-bg);
  border-color: var(--accent-soft-border);
  color: var(--text-primary);
}

.filter-controls {
  display: flex;
  align-items: flex-end;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 175px;
}

.filter-search {
  flex: 1 1 240px;
}

.filter-sm {
  min-width: 135px;
}

.filter-label {
  font-size: 0.76rem;
  color: var(--text-muted);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.filter-reset-wrap {
  display: flex;
  align-items: flex-end;
}

.results-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.results-count {
  font-size: 0.92rem;
  font-weight: 700;
}

.results-range {
  font-size: 0.82rem;
}

.lab-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 1.05rem;
}

.pagination {
  margin-top: 0.5rem;
  padding-top: 1.1rem;
  border-top: 1px solid var(--border-hairline);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.page-numbers {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.page-btn {
  min-width: 44px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}

@media (max-width: 640px) {
  .lab-grid {
    grid-template-columns: 1fr;
  }

  .filter-field,
  .filter-sm {
    flex: 1 1 140px;
    min-width: 0;
  }
}
</style>
