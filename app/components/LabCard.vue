<script setup lang="ts">
import { DOMAIN_LABELS, type LabDomain, type ProgressStatus } from '../../shared/labContract'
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

function difficultyLabel(level: number): string {
  if (level === 0) return 'Fundamental'
  if (level === 1) return 'Easy'
  if (level === 2) return 'Medium'
  return 'Hard'
}

function domainAccent(domain: LabDomain): string {
  if (domain === 'recon-enumeration') return 'var(--domain-recon)'
  if (domain === 'web-exploitation') return 'var(--domain-web)'
  if (domain === 'auth-access-control') return 'var(--domain-auth)'
  if (domain === 'linux-privesc') return 'var(--domain-privesc)'
  return 'var(--domain-network)'
}

const primaryTarget = computed(() => props.lab.targets[0] ?? null)
</script>

<template>
  <article :class="['lab-card', { 'lab-card-running': lab.runtime_state === 'running' }]">
    <NuxtLink :to="`/labs/${lab.id}`" class="card-banner" tabindex="-1" aria-hidden="true">
      <div class="banner-top-row">
        <span :class="['status-label', `status-${lab.status}`]">{{ formatStatus(lab.status) }}</span>
        <span v-if="lab.runtime_state === 'running'" class="status-label status-running">Running</span>
      </div>
      <div class="banner-icon-stage">
        <DomainIcon :domain="lab.domain" :size="52" />
      </div>
      <div class="banner-accent-line" :style="{ backgroundColor: domainAccent(lab.domain) }" />
    </NuxtLink>

    <div class="card-content">
      <div class="card-meta-row">
        <span class="domain-tag" :style="{ color: domainAccent(lab.domain) }">
          {{ DOMAIN_LABELS[lab.domain] }}
        </span>
        <span class="diff-bars" :title="`Level ${lab.level} (${difficultyLabel(lab.level)})`">
          <span
            v-for="n in 4"
            :key="n"
            :class="['diff-bar', { 'diff-bar-on': n <= lab.level + 1 }]"
          />
          <span class="diff-text mono">L{{ lab.level }}</span>
        </span>
      </div>

      <h3 class="card-title">
        <NuxtLink :to="`/labs/${lab.id}`" class="card-link">{{ lab.title }}</NuxtLink>
      </h3>

      <p class="muted card-summary">{{ lab.summary }}</p>

      <div class="card-tech-row mono">
        <span v-if="primaryTarget" class="tech-chip">
          {{ lab.runtime_state === 'running' ? `${primaryTarget.protocol.toUpperCase()} :${primaryTarget.port}` : `${primaryTarget.protocol.toUpperCase()} dynamic` }}
        </span>
        <span class="muted">Hints {{ lab.hints_used }}/3</span>
        <span class="muted">Tries {{ lab.attempts }}</span>
      </div>
    </div>

    <div class="card-footer">
      <span class="footer-diff muted">{{ difficultyLabel(lab.level) }}</span>
      <NuxtLink :to="`/labs/${lab.id}`" class="card-cta">
        <span>{{ lab.status === 'solved' ? 'Review Lab' : lab.status === 'in_progress' ? 'Continue' : 'Open Lab' }}</span>
        <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
          <path d="M3.5 8h9m-3.5-3.5L12.5 8 9 11.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </NuxtLink>
    </div>
  </article>
</template>

<style scoped>
.lab-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  overflow: hidden;
  min-width: 0;
  box-shadow: var(--card-shadow), var(--card-top-highlight);
  transition: border-color 140ms ease, transform 140ms ease;
}

.lab-card:hover {
  border-color: var(--border-strong);
  transform: translateY(-2px);
}

.lab-card-running {
  border-color: var(--status-active-border);
}

.card-banner {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 126px;
  padding: 0.75rem 0.9rem 0.9rem;
  background-color: var(--banner-bg);
  background-image: radial-gradient(var(--banner-pattern) 1px, transparent 1px);
  background-size: 14px 14px;
  text-decoration: none;
}

.banner-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  z-index: 1;
}

.banner-icon-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.35rem 0;
}

.banner-accent-line {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  opacity: 0.85;
}

.card-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.95rem 1.05rem 0.85rem;
  min-width: 0;
}

.card-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.domain-tag {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.diff-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 3px;
}

.diff-bar {
  width: 4px;
  border-radius: 1px;
  background: var(--track-bg);
}

.diff-bar:nth-child(1) { height: 6px; }
.diff-bar:nth-child(2) { height: 9px; }
.diff-bar:nth-child(3) { height: 12px; }
.diff-bar:nth-child(4) { height: 15px; }

.diff-bar-on {
  background: var(--accent-primary);
}

.diff-text {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-muted);
  margin-left: 4px;
  line-height: 1;
}

.card-title {
  margin: 0.1rem 0 0;
  font-size: 1.04rem;
  font-weight: 700;
  line-height: 1.3;
}

.card-link {
  color: var(--text-primary);
  text-decoration: none;
}

.card-link:hover {
  color: var(--accent-primary);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.card-summary {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.48;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-tech-row {
  margin-top: auto;
  padding-top: 0.45rem;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
  font-size: 0.76rem;
}

.tech-chip {
  padding: 0.18rem 0.48rem;
  border-radius: var(--radius-sm);
  background: var(--bg-inset);
  border: 1px solid var(--border-hairline);
  color: var(--text-primary);
  font-weight: 600;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem 1.05rem;
  border-top: 1px solid var(--border-hairline);
  background: var(--bg-inset);
}

.footer-diff {
  font-size: 0.8rem;
  font-weight: 600;
}

.card-cta {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 36px;
  padding: 0.25rem 0.55rem;
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  text-decoration: none;
  font-size: 0.84rem;
  font-weight: 700;
  transition: color 120ms ease, background-color 120ms ease;
}

.card-cta:hover {
  color: var(--accent-primary);
  background: var(--bg-surface);
}
</style>
