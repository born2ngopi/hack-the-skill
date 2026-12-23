<script setup lang="ts">
const props = defineProps<{
  solved: number
  total: number
  rankLabel: string
}>()

const radius = 54
const circumference = 2 * Math.PI * radius

const percent = computed(() => (props.total > 0 ? Math.round((props.solved / props.total) * 100) : 0))
const dashOffset = computed(() => circumference - (percent.value / 100) * circumference)
</script>

<template>
  <div class="ring-wrap">
    <svg viewBox="0 0 132 132" width="132" height="132" class="ring-svg" role="img" :aria-label="`${percent}% labs solved (${solved} of ${total})`">
      <circle
        cx="66"
        cy="66"
        :r="radius"
        fill="none"
        stroke="var(--track-bg)"
        stroke-width="11"
      />
      <circle
        cx="66"
        cy="66"
        :r="radius"
        fill="none"
        stroke="var(--accent-primary)"
        stroke-width="11"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dashOffset"
        transform="rotate(-90 66 66)"
        class="ring-progress"
      />
    </svg>
    <div class="ring-center">
      <span class="ring-pct mono">{{ percent }}%</span>
      <span class="ring-sub muted">{{ rankLabel }}</span>
    </div>
  </div>
</template>

<style scoped>
.ring-wrap {
  position: relative;
  width: 132px;
  height: 132px;
  flex-shrink: 0;
}

.ring-svg {
  display: block;
}

.ring-progress {
  transition: stroke-dashoffset 400ms ease;
}

.ring-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  pointer-events: none;
}

.ring-pct {
  font-size: 1.35rem;
  font-weight: 800;
  line-height: 1.1;
  color: var(--text-primary);
}

.ring-sub {
  font-size: 0.72rem;
  font-weight: 600;
  margin-top: 0.15rem;
}
</style>
