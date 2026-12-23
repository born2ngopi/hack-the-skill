<script setup lang="ts">
import { DOMAIN_LABELS, LAB_DOMAINS, LAB_LEVELS, type LabDomain } from '../../shared/labContract'
import type { DomainMatrix } from '../../shared/apiTypes'

const props = defineProps<{
  matrix: DomainMatrix
}>()

const domainRows = computed(() =>
  LAB_DOMAINS.map((domain) => {
    let total = 0
    let solved = 0
    for (const lvl of LAB_LEVELS) {
      total += props.matrix[domain][lvl].total
      solved += props.matrix[domain][lvl].solved
    }
    const pct = total > 0 ? Math.round((solved / total) * 100) : 0
    return { domain, label: DOMAIN_LABELS[domain], total, solved, pct }
  }),
)

function domainColorVar(domain: LabDomain): string {
  if (domain === 'recon-enumeration') return 'var(--domain-recon)'
  if (domain === 'web-exploitation') return 'var(--domain-web)'
  if (domain === 'auth-access-control') return 'var(--domain-auth)'
  if (domain === 'linux-privesc') return 'var(--domain-privesc)'
  return 'var(--domain-network)'
}
</script>

<template>
  <section class="panel" aria-labelledby="domain-bars-heading">
    <div class="section-head">
      <h2 id="domain-bars-heading" class="panel-title">Domain Breakdown</h2>
      <NuxtLink to="/labs" class="head-link">Filter in Library</NuxtLink>
    </div>

    <div class="bars-list">
      <NuxtLink
        v-for="row in domainRows"
        :key="row.domain"
        :to="`/labs?domain=${row.domain}`"
        class="bar-row"
      >
        <div class="bar-top">
          <div class="bar-name">
            <span class="bar-dot" :style="{ backgroundColor: domainColorVar(row.domain) }" aria-hidden="true" />
            <span>{{ row.label }}</span>
          </div>
          <div class="bar-metrics mono">
            <span>{{ row.solved }}/{{ row.total }}</span>
            <span class="muted bar-pct">{{ row.pct }}%</span>
          </div>
        </div>
        <div class="bar-track" role="progressbar" :aria-valuenow="row.pct" aria-valuemin="0" aria-valuemax="100" :aria-label="`${row.label}: ${row.pct}%`">
          <div
            class="bar-fill"
            :style="{ width: `${row.pct}%`, backgroundColor: domainColorVar(row.domain) }"
          />
        </div>
      </NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.9rem;
}

.section-head .panel-title {
  margin: 0;
}

.head-link {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--text-muted);
  text-decoration: none;
}

.head-link:hover {
  color: var(--accent-primary);
  text-decoration: underline;
}

.bars-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.bar-row {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.55rem 0.7rem;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  background: var(--bg-inset);
  text-decoration: none;
  color: var(--text-primary);
  transition: border-color 120ms ease, background-color 120ms ease;
}

.bar-row:hover {
  border-color: var(--border-strong);
  background: var(--bg-surface-elevated);
}

.bar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.88rem;
  font-weight: 600;
}

.bar-name {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.bar-dot {
  width: 9px;
  height: 9px;
  border-radius: 2px;
  flex-shrink: 0;
}

.bar-metrics {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.82rem;
}

.bar-pct {
  min-width: 36px;
  text-align: right;
}

.bar-track {
  height: 8px;
  border-radius: 99px;
  background: var(--track-bg);
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 99px;
  transition: width 350ms ease;
}
</style>
