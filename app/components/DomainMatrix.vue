<script setup lang="ts">
import { LAB_DOMAINS, LAB_LEVELS, type LabDomain } from '../../shared/labContract'
import type { DomainMatrix } from '../../shared/apiTypes'

defineProps<{
  matrix: DomainMatrix
  selectedDomain: LabDomain | 'all'
}>()

const emit = defineEmits<{
  selectDomain: [domain: LabDomain | 'all']
}>()

const { t, domainLabel } = useLocale()
</script>

<template>
  <section class="panel" aria-labelledby="matrix-heading">
    <div class="matrix-header">
      <h2 id="matrix-heading" class="panel-title">{{ t('matrix.title') }}</h2>
      <button
        v-if="selectedDomain !== 'all'"
        type="button"
        class="btn btn-sm"
        @click="emit('selectDomain', 'all')"
      >
        {{ t('matrix.showAllDomains') }}
      </button>
    </div>
    <div class="matrix-scroll">
      <table class="matrix-table">
        <thead>
          <tr>
            <th scope="col">{{ t('matrix.domainCol') }}</th>
            <th v-for="lvl in LAB_LEVELS" :key="lvl" scope="col">{{ t('matrix.levelCol', { level: lvl }) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="domain in LAB_DOMAINS"
            :key="domain"
            :class="{ 'row-selected': selectedDomain === domain }"
          >
            <th scope="row">
              <button
                type="button"
                class="domain-filter-btn"
                :aria-pressed="selectedDomain === domain"
                @click="emit('selectDomain', selectedDomain === domain ? 'all' : domain)"
              >
                {{ domainLabel(domain) }}
              </button>
            </th>
            <td v-for="lvl in LAB_LEVELS" :key="lvl" class="mono cell">
              <span
                v-if="matrix[domain][lvl].total > 0"
                :class="{
                  'cell-done': matrix[domain][lvl].solved === matrix[domain][lvl].total,
                  'cell-partial': matrix[domain][lvl].solved > 0 && matrix[domain][lvl].solved < matrix[domain][lvl].total,
                }"
              >
                {{ matrix[domain][lvl].solved }}/{{ matrix[domain][lvl].total }}
              </span>
              <span v-else class="muted">-</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.matrix-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.matrix-header .panel-title {
  margin: 0;
}

.matrix-scroll {
  overflow-x: auto;
}

.matrix-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.matrix-table th,
.matrix-table td {
  text-align: left;
  padding: 0.45rem 0.6rem;
  border-bottom: 1px solid var(--border-hairline);
}

.matrix-table thead th {
  color: var(--text-muted);
  font-weight: 600;
  font-size: 0.82rem;
}

.row-selected {
  background: var(--bg-surface-alt);
}

.domain-filter-btn {
  background: none;
  border: none;
  color: var(--text-primary);
  font: inherit;
  font-weight: 500;
  padding: 0.35rem 0;
  min-height: 44px;
  text-align: left;
}

.domain-filter-btn:hover {
  color: var(--accent-amber);
}

.cell {
  white-space: nowrap;
}

.cell-done {
  color: var(--status-solved);
  font-weight: 600;
}

.cell-partial {
  color: var(--accent-amber);
  font-weight: 600;
}
</style>
