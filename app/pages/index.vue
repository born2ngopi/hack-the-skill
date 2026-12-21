<script setup lang="ts">
import {
  DOMAIN_LABELS,
  LAB_DOMAINS,
  LAB_LEVELS,
  type LabDomain,
  type LabLevel,
  type ProgressStatus,
} from '../../shared/labContract'
import type { LabsIndexResponse } from '../../shared/apiTypes'

const PAGE_SIZE = 6

const { data, pending, error, refresh } = await useFetch<LabsIndexResponse>('/api/labs', {
  key: 'labs-overview',
})

const selectedDomain = ref<LabDomain | 'all'>('all')
const selectedLevel = ref<LabLevel | 'all'>('all')
const selectedStatus = ref<ProgressStatus | 'all'>('all')
const currentPage = ref(1)

const filteredLabs = computed(() => {
  const list = data.value?.labs ?? []
  return list.filter((lab) => {
    if (selectedDomain.value !== 'all' && lab.domain !== selectedDomain.value) return false
    if (selectedLevel.value !== 'all' && lab.level !== selectedLevel.value) return false
    if (selectedStatus.value !== 'all' && lab.status !== selectedStatus.value) return false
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
  () => selectedDomain.value !== 'all' || selectedLevel.value !== 'all' || selectedStatus.value !== 'all',
)

watch([selectedDomain, selectedLevel, selectedStatus], () => {
  currentPage.value = 1
})

watch(totalPages, (maxPage) => {
  if (currentPage.value > maxPage) {
    currentPage.value = maxPage
  }
})

function resetFilters() {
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
  <div class="workbench">
    <div class="page-head">
      <div>
        <h1 class="page-title">Security Lab Workbench</h1>
        <p class="muted page-subtitle">
          Start a pre-validated local container, attack from your Arch terminal, and verify the flag.
        </p>
      </div>
      <button type="button" class="btn" :disabled="pending" @click="refresh()">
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
      <p class="muted">Loading labs and live container status...</p>
    </div>

    <template v-else-if="data">
      <DomainMatrix
        :matrix="data.matrix"
        :selected-domain="selectedDomain"
        @select-domain="selectedDomain = $event"
      />

      <section class="panel" aria-labelledby="labs-heading">
        <div class="list-toolbar">
          <div>
            <h2 id="labs-heading" class="panel-title">Available Labs ({{ filteredLabs.length }})</h2>
            <p class="muted range-caption">{{ pageRangeLabel }}</p>
          </div>
          <div class="filters">
            <label class="filter-field">
              <span class="filter-label">Domain</span>
              <select v-model="selectedDomain" class="select">
                <option value="all">All Domains</option>
                <option v-for="d in LAB_DOMAINS" :key="d" :value="d">{{ DOMAIN_LABELS[d] }}</option>
              </select>
            </label>
            <label class="filter-field filter-field-sm">
              <span class="filter-label">Level</span>
              <select v-model="selectedLevel" class="select">
                <option value="all">All Levels</option>
                <option v-for="lvl in LAB_LEVELS" :key="lvl" :value="lvl">Level {{ lvl }}</option>
              </select>
            </label>
            <label class="filter-field">
              <span class="filter-label">Status</span>
              <select v-model="selectedStatus" class="select">
                <option value="all">All Statuses</option>
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="solved">Solved</option>
                <option value="skipped">Skipped</option>
              </select>
            </label>
          </div>
        </div>

        <div v-if="filteredLabs.length === 0" class="empty-state">
          <p class="muted">No labs match the current filter.</p>
          <button
            v-if="hasActiveFilters"
            type="button"
            class="btn btn-sm"
            @click="resetFilters"
          >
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
      </section>
    </template>
  </div>
</template>

<style scoped>
.workbench {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.page-title {
  margin: 0;
  font-size: clamp(1.35rem, 2.5vw, 1.75rem);
  line-height: 1.2;
}

.page-subtitle {
  margin: 0.35rem 0 0;
}

.hint-line {
  margin-top: 0.4rem;
  font-size: 0.84rem;
}

.list-toolbar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.1rem;
}

.list-toolbar .panel-title {
  margin: 0;
}

.range-caption {
  margin: 0.2rem 0 0;
  font-size: 0.82rem;
}

.filters {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 165px;
}

.filter-field-sm {
  min-width: 130px;
}

.filter-label {
  font-size: 0.78rem;
  color: var(--text-muted);
  font-weight: 600;
}

.lab-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 0.9rem;
}

.pagination {
  margin-top: 1.25rem;
  padding-top: 1rem;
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
  padding: 1.5rem 0;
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
  .filter-field-sm {
    flex: 1 1 140px;
    min-width: 0;
  }
}
</style>
