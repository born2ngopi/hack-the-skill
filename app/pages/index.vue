<script setup lang="ts">
import { DOMAIN_LABELS, LAB_LEVELS, type LabLevel } from '../../shared/labContract'
import type { LabsIndexResponse } from '../../shared/apiTypes'

const XP_BY_LEVEL: Record<LabLevel, number> = {
  0: 100,
  1: 200,
  2: 350,
  3: 500,
}

const RANKS = [
  { name: 'Novice', minXp: 0, nextXp: 200 },
  { name: 'Apprentice', minXp: 200, nextXp: 600 },
  { name: 'Practitioner', minXp: 600, nextXp: 1200 },
  { name: 'Specialist', minXp: 1200, nextXp: 2000 },
  { name: 'Operator', minXp: 2000, nextXp: 3000 },
]

const { locale } = useLocale()
const { data, pending, error, refresh } = await useFetch<LabsIndexResponse>('/api/labs', {
  key: 'labs-overview',
  query: { lang: locale },
})

const labs = computed(() => data.value?.labs ?? [])
const solvedLabs = computed(() => labs.value.filter((l) => l.status === 'solved'))
const totalSolved = computed(() => solvedLabs.value.length)
const totalLabs = computed(() => labs.value.length)

const totalXp = computed(() => solvedLabs.value.reduce((acc, lab) => acc + XP_BY_LEVEL[lab.level], 0))
const cleanSolves = computed(() => solvedLabs.value.filter((l) => l.hints_used === 0).length)
const totalAttempts = computed(() => labs.value.reduce((acc, l) => acc + l.attempts, 0))

const currentRank = computed(() => {
  let matched = RANKS[0]
  for (const r of RANKS) {
    if (totalXp.value >= r.minXp) matched = r
  }
  return matched
})

const rankProgressPct = computed(() => {
  const span = Math.max(1, currentRank.value.nextXp - currentRank.value.minXp)
  const gained = Math.max(0, totalXp.value - currentRank.value.minXp)
  return Math.min(100, Math.round((gained / span) * 100))
})

const levelBreakdown = computed(() =>
  LAB_LEVELS.map((lvl) => {
    const atLevel = labs.value.filter((l) => l.level === lvl)
    const solvedAtLevel = atLevel.filter((l) => l.status === 'solved').length
    return { level: lvl, total: atLevel.length, solved: solvedAtLevel }
  }),
)

const spotlightLab = computed(() => {
  const running = labs.value.find((l) => l.runtime_state === 'running' || l.runtime_state === 'starting')
  if (running) return { lab: running, label: 'Active Container' }

  const inProgress = labs.value.find((l) => l.status === 'in_progress')
  if (inProgress) return { lab: inProgress, label: 'Continue Mission' }

  const nextUnsolved = [...labs.value]
    .filter((l) => l.status === 'not_started')
    .sort((a, b) => a.level - b.level || a.id.localeCompare(b.id))[0]
  if (nextUnsolved) return { lab: nextUnsolved, label: 'Recommended Next Lab' }

  return null
})

const nextUpLabs = computed(() => {
  const spotlightId = spotlightLab.value?.lab.id
  return [...labs.value]
    .filter((l) => l.status !== 'solved' && l.id !== spotlightId)
    .sort((a, b) => {
      if (a.status === 'in_progress' && b.status !== 'in_progress') return -1
      if (b.status === 'in_progress' && a.status !== 'in_progress') return 1
      return a.level - b.level || a.id.localeCompare(b.id)
    })
    .slice(0, 3)
})
</script>

<template>
  <div class="dashboard">
    <div class="dash-head">
      <div>
        <h1 class="dash-title">Operator Dashboard</h1>
        <p class="muted dash-subtitle">
          Track multi-domain lab mastery and launch your next local Docker target.
        </p>
      </div>
      <div class="dash-head-actions">
        <button type="button" class="btn btn-sm" :disabled="pending" @click="refresh()">
          {{ pending ? 'Syncing...' : 'Sync Status' }}
        </button>
        <NuxtLink to="/labs" class="btn btn-primary btn-sm">Browse Labs Library</NuxtLink>
      </div>
    </div>

    <div v-if="data?.dockerError" class="alert alert-error" role="alert">
      <strong>Docker unavailable:</strong> {{ data.dockerError.message }}
      <div v-if="data.dockerError.hint" class="mono hint-line">{{ data.dockerError.hint }}</div>
    </div>

    <div v-if="error" class="alert alert-error" role="alert">
      Failed to load dashboard: {{ error.message }}
    </div>

    <div v-else-if="pending && !data" class="panel">
      <p class="muted">Loading operator stats and lab inventory...</p>
    </div>

    <template v-else-if="data">
      <div class="dash-grid">
        <div class="dash-main">
          <!-- Hero Spotlight Card -->
          <section v-if="spotlightLab" class="panel spotlight-card" aria-labelledby="spotlight-heading">
            <div class="spotlight-top">
              <NuxtLink :to="`/labs/${spotlightLab.lab.id}`" class="spotlight-emblem" tabindex="-1" aria-hidden="true">
                <DomainIcon :domain="spotlightLab.lab.domain" :size="48" />
              </NuxtLink>
              <div class="spotlight-meta">
                <div class="spotlight-badges">
                  <span class="status-label status-running">{{ spotlightLab.label }}</span>
                  <span class="mono level-tag">Level {{ spotlightLab.lab.level }}</span>
                  <span class="muted">{{ DOMAIN_LABELS[spotlightLab.lab.domain] }}</span>
                </div>
                <h2 id="spotlight-heading" class="spotlight-title">
                  <NuxtLink :to="`/labs/${spotlightLab.lab.id}`" class="spotlight-link">
                    {{ spotlightLab.lab.title }}
                  </NuxtLink>
                </h2>
                <p class="muted spotlight-summary">{{ spotlightLab.lab.summary }}</p>
              </div>
            </div>

            <div class="spotlight-footer">
              <div class="spotlight-target mono">
                <span v-if="spotlightLab.lab.targets[0]">
                  {{ spotlightLab.lab.targets[0].protocol.toUpperCase() }} 127.0.0.1:{{ spotlightLab.lab.targets[0].port }}
                </span>
                <span class="muted">Hints: {{ spotlightLab.lab.hints_used }}/3</span>
              </div>
              <div class="spotlight-actions">
                <NuxtLink to="/labs" class="btn btn-sm">See All Labs</NuxtLink>
                <NuxtLink :to="`/labs/${spotlightLab.lab.id}`" class="btn btn-primary btn-sm">
                  {{ spotlightLab.lab.status === 'in_progress' || spotlightLab.lab.runtime_state === 'running' ? 'Continue Lab' : 'Start Lab' }}
                </NuxtLink>
              </div>
            </div>
          </section>

          <section v-else class="panel spotlight-card">
            <h2 class="panel-title">All Current Labs Solved</h2>
            <p class="muted">
              You have solved all {{ totalLabs }} labs in this workspace. Run the create-new-labs skill to generate your next challenge.
            </p>
            <NuxtLink to="/labs" class="btn btn-primary btn-sm">Review Completed Labs</NuxtLink>
          </section>

          <!-- Domain Breakdown Horizontal Bars -->
          <DomainProgressBars :matrix="data.matrix" />
        </div>

        <!-- Right Sidebar: Operator Rank + Donut Ring + Level Breakdown -->
        <aside class="dash-side" aria-label="Operator Progress">
          <section class="panel rank-card" aria-labelledby="rank-heading">
            <h2 id="rank-heading" class="panel-title">Rank &amp; Completion</h2>

            <div class="rank-hero">
              <CompletionRing :solved="totalSolved" :total="totalLabs" :rank-label="currentRank.name" />
              <div class="rank-details">
                <div class="rank-name">{{ currentRank.name }}</div>
                <div class="rank-xp mono">
                  <span class="xp-val">{{ totalXp }} XP</span>
                  <span class="muted">/ {{ currentRank.nextXp }} XP</span>
                </div>
                <div class="xp-track" role="progressbar" :aria-valuenow="rankProgressPct" aria-valuemin="0" aria-valuemax="100" aria-label="XP progress to next rank">
                  <div class="xp-fill" :style="{ width: `${rankProgressPct}%` }" />
                </div>
                <div class="rank-mini-stats mono">
                  <div>
                    <span class="muted">Solved</span>
                    <strong>{{ totalSolved }}/{{ totalLabs }}</strong>
                  </div>
                  <div>
                    <span class="muted">0-Hint</span>
                    <strong>{{ cleanSolves }}</strong>
                  </div>
                  <div>
                    <span class="muted">Tries</span>
                    <strong>{{ totalAttempts }}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div class="level-section">
              <h3 class="sub-label">Level Breakdown</h3>
              <div class="level-grid">
                <NuxtLink
                  v-for="item in levelBreakdown"
                  :key="item.level"
                  :to="`/labs?level=${item.level}`"
                  class="level-box"
                >
                  <span class="muted level-box-name">Level {{ item.level }}</span>
                  <span class="mono level-box-val">
                    {{ item.total > 0 ? `${item.solved}/${item.total}` : '-' }}
                  </span>
                </NuxtLink>
              </div>
            </div>
          </section>
        </aside>
      </div>

      <!-- Next Up Queue -->
      <section v-if="nextUpLabs.length > 0" class="next-section" aria-labelledby="next-up-heading">
        <div class="section-head">
          <h2 id="next-up-heading" class="section-title">Up Next in Queue</h2>
          <NuxtLink to="/labs" class="head-link">View all {{ totalLabs }} labs</NuxtLink>
        </div>
        <div class="next-grid">
          <LabCard v-for="lab in nextUpLabs" :key="lab.id" :lab="lab" />
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.dash-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.dash-title {
  margin: 0;
  font-size: clamp(1.5rem, 2.8vw, 1.95rem);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.15;
}

.dash-subtitle {
  margin: 0.3rem 0 0;
  font-size: 0.94rem;
}

.dash-head-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.hint-line {
  margin-top: 0.35rem;
  font-size: 0.83rem;
}

.dash-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.dash-main,
.dash-side {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
}

.spotlight-card {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.spotlight-top {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
}

.spotlight-emblem {
  width: 72px;
  height: 72px;
  border-radius: var(--radius-md);
  background: var(--banner-bg);
  border: 1px solid var(--border-hairline);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.spotlight-meta {
  flex: 1;
  min-width: 0;
}

.spotlight-badges {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  font-size: 0.82rem;
  margin-bottom: 0.45rem;
}

.level-tag {
  font-weight: 700;
  color: var(--text-primary);
}

.spotlight-title {
  margin: 0 0 0.35rem;
  font-size: 1.22rem;
  font-weight: 700;
  line-height: 1.25;
}

.spotlight-link {
  color: var(--text-primary);
  text-decoration: none;
}

.spotlight-link:hover {
  color: var(--accent-primary);
  text-decoration: underline;
  text-underline-offset: 4px;
}

.spotlight-summary {
  margin: 0;
  font-size: 0.9rem;
}

.spotlight-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding-top: 0.95rem;
  border-top: 1px solid var(--border-hairline);
  flex-wrap: wrap;
}

.spotlight-target {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  font-size: 0.82rem;
  flex-wrap: wrap;
}

.spotlight-actions {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-wrap: wrap;
}

.rank-hero {
  display: flex;
  align-items: center;
  gap: 1.2rem;
  padding-bottom: 1.1rem;
  border-bottom: 1px solid var(--border-hairline);
  flex-wrap: wrap;
}

.rank-details {
  flex: 1 1 170px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.rank-name {
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: -0.01em;
}

.rank-xp {
  font-size: 0.85rem;
  display: flex;
  gap: 0.35rem;
}

.xp-val {
  color: var(--accent-primary);
  font-weight: 700;
}

.xp-track {
  height: 7px;
  border-radius: 99px;
  background: var(--track-bg);
  overflow: hidden;
}

.xp-fill {
  height: 100%;
  border-radius: 99px;
  background: var(--accent-primary);
  transition: width 350ms ease;
}

.rank-mini-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.45rem;
  margin-top: 0.35rem;
  font-size: 0.78rem;
}

.rank-mini-stats > div {
  background: var(--bg-inset);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-sm);
  padding: 0.4rem 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.level-section {
  margin-top: 1rem;
}

.sub-label {
  margin: 0 0 0.6rem;
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
}

.level-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
}

.level-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.55rem 0.4rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hairline);
  background: var(--bg-inset);
  text-decoration: none;
  color: var(--text-primary);
  transition: border-color 120ms ease;
}

.level-box:hover {
  border-color: var(--accent-primary);
}

.level-box-name {
  font-size: 0.75rem;
  font-weight: 600;
}

.level-box-val {
  font-size: 0.9rem;
  font-weight: 700;
}

.next-section {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.section-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: -0.015em;
}

.head-link {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--text-muted);
  text-decoration: none;
}

.head-link:hover {
  color: var(--accent-primary);
  text-decoration: underline;
}

.next-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 1rem;
}

@media (max-width: 920px) {
  .dash-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .spotlight-top {
    flex-direction: column;
  }

  .next-grid {
    grid-template-columns: 1fr;
  }

  .level-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
