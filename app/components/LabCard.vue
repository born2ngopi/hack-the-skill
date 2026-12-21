<script setup lang="ts">
import { DOMAIN_LABELS, type ProgressStatus } from '../../shared/labContract'
import type { LabSummaryItem } from '../../shared/apiTypes'

const props = defineProps<{
  lab: LabSummaryItem
}>()

function formatStatus(status: ProgressStatus): string {
  if (status === 'not_started') return 'Not Started'
  if (status === 'in_progress') return 'In Progress'
  if (status === 'solved') return 'Solved'
  return 'Skipped'
}

const primaryTarget = computed(() => props.lab.targets[0] ?? null)
</script>

<template>
  <article :class="['lab-card', { 'lab-card-running': lab.runtime_state === 'running' }]">
    <div class="card-top">
      <div class="card-tags">
        <span class="mono level-chip">L{{ lab.level }}</span>
        <span class="domain-label">{{ DOMAIN_LABELS[lab.domain] }}</span>
      </div>
      <div class="card-statuses">
        <span v-if="lab.runtime_state === 'running'" class="status-label status-running">Running</span>
        <span :class="['status-label', `status-${lab.status}`]">{{ formatStatus(lab.status) }}</span>
      </div>
    </div>

    <div class="card-body">
      <h3 class="card-title">
        <NuxtLink :to="`/labs/${lab.id}`" class="card-link">{{ lab.title }}</NuxtLink>
      </h3>
      <p class="muted card-summary">{{ lab.summary }}</p>
    </div>

    <div v-if="primaryTarget" class="card-target mono">
      <span class="target-proto">{{ primaryTarget.protocol.toUpperCase() }}</span>
      <span class="muted">127.0.0.1:{{ primaryTarget.port }}</span>
    </div>

    <div class="card-footer">
      <div class="card-stats mono muted">
        <span>Hints {{ lab.hints_used }}/3</span>
        <span>Tries {{ lab.attempts }}</span>
      </div>
      <NuxtLink :to="`/labs/${lab.id}`" class="btn btn-primary btn-sm">Open Lab</NuxtLink>
    </div>
  </article>
</template>

<style scoped>
.lab-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem 1.05rem;
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  background: var(--bg-canvas);
  min-width: 0;
  transition: border-color 120ms ease, background-color 120ms ease;
}

.lab-card:hover {
  border-color: #4a5872;
  background: #12161d;
}

.lab-card-running {
  border-color: #6b5221;
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.card-tags,
.card-statuses {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.level-chip {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--accent-amber);
  background: var(--bg-surface);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  padding: 0.14rem 0.42rem;
}

.domain-label {
  font-size: 0.82rem;
  color: var(--text-muted);
  font-weight: 500;
}

.card-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
}

.card-title {
  margin: 0;
  font-size: 1.02rem;
  line-height: 1.3;
}

.card-link {
  color: var(--text-primary);
  text-decoration: none;
}

.card-link:hover {
  color: var(--accent-amber);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.card-summary {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-target {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.8rem;
  padding: 0.3rem 0.55rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hairline);
  background: var(--bg-surface);
  align-self: flex-start;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

.target-proto {
  color: var(--text-primary);
  font-weight: 600;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding-top: 0.7rem;
  border-top: 1px solid var(--border-hairline);
  flex-wrap: wrap;
}

.card-stats {
  display: flex;
  gap: 0.75rem;
  font-size: 0.8rem;
}
</style>
