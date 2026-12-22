<script setup lang="ts">
import type { ActiveLabInfo } from '../../shared/apiTypes'

const props = defineProps<{
  activeLab: ActiveLabInfo
}>()

const emit = defineEmits<{
  stopped: []
}>()

const stopping = ref(false)
const copied = ref(false)
const stopError = ref('')
const { t } = useLocale()

async function copyEntrypoint() {
  if (!props.activeLab.entrypoint) return
  try {
    await navigator.clipboard.writeText(props.activeLab.entrypoint)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}

async function stopAll() {
  stopping.value = true
  stopError.value = ''
  try {
    await $fetch('/api/labs/stop-all', { method: 'POST' })
    emit('stopped')
  } catch (err: unknown) {
    const e = err as { data?: { data?: { message?: string }; message?: string }; message?: string }
    stopError.value = e.data?.data?.message || e.data?.message || e.message || t('activeBar.stopErrorFallback')
  } finally {
    stopping.value = false
  }
}
</script>

<template>
  <div class="active-bar" role="status" aria-live="polite">
    <div class="active-bar-inner">
      <div class="active-info">
        <span class="status-label status-running">{{ t('activeBar.badge') }}</span>
        <NuxtLink :to="`/labs/${activeLab.id}`" class="active-title">{{ activeLab.title }}</NuxtLink>
        <code v-if="activeLab.entrypoint" class="mono active-target">{{ activeLab.entrypoint }}</code>
      </div>
      <div class="active-actions">
        <button v-if="activeLab.entrypoint" type="button" class="btn btn-sm" @click="copyEntrypoint">
          {{ copied ? t('activeBar.copied') : t('activeBar.copyTarget') }}
        </button>
        <button type="button" class="btn btn-danger btn-sm" :disabled="stopping" @click="stopAll">
          {{ stopping ? t('activeBar.stopping') : t('activeBar.stopAll') }}
        </button>
      </div>
    </div>
    <p v-if="stopError" class="active-error">{{ stopError }}</p>
  </div>
</template>

<style scoped>
.active-bar {
  background: #1b1914;
  border-bottom: 1px solid #6b5221;
}

.active-bar-inner {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0.6rem 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  flex-wrap: wrap;
}

.active-info {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
  min-width: 0;
}

.active-title {
  color: var(--text-primary);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.active-target {
  color: var(--accent-amber);
  font-size: 0.85rem;
  word-break: break-all;
}

.active-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.active-error {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 1.25rem 0.6rem;
  color: var(--status-error);
  font-size: 0.85rem;
}
</style>
