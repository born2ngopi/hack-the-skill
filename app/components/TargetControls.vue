<script setup lang="ts">
import type { ApiErrorData, RuntimeState } from '../../shared/apiTypes'
import type { LabTarget } from '../../shared/labContract'

const props = defineProps<{
  labId: string
  state: RuntimeState
  error: ApiErrorData | null
  logs: string[]
  targets: Array<LabTarget & { resolvedEntrypoint: string }>
}>()

const emit = defineEmits<{
  actionStarted: []
}>()

const actionError = ref<ApiErrorData | null>(null)
const pendingAction = ref<string | null>(null)
const copiedIndex = ref<number | null>(null)
const showLogs = ref(false)
const { locale, t, runtimeLabel, localizeError } = useLocale()

const idlePortHint = computed(() =>
  locale.value === 'id'
    ? 'Klik Mulai Lab untuk mengalokasikan port dinamis (127.0.0.1:18000+).'
    : 'Click Start Lab to allocate a live dynamic port (127.0.0.1:18000+).',
)

const isTransitioning = computed(() => props.state === 'starting' || props.state === 'stopping' || props.state === 'building')
const displayedError = computed(() => localizeError(actionError.value || props.error))

async function runAction(action: 'start' | 'stop' | 'reset' | 'purge') {
  pendingAction.value = action
  actionError.value = null
  try {
    await $fetch(`/api/labs/${props.labId}/${action}`, { method: 'POST' })
    emit('actionStarted')
  } catch (err: unknown) {
    const e = err as { data?: { data?: ApiErrorData; message?: string }; message?: string }
    actionError.value = e.data?.data || {
      code: 'internal_error',
      message: e.data?.message || e.message || t('controls.actionFailed'),
    }
  } finally {
    pendingAction.value = null
  }
}

async function copyTarget(text: string, idx: number) {
  try {
    await navigator.clipboard.writeText(text)
    copiedIndex.value = idx
    setTimeout(() => {
      copiedIndex.value = null
    }, 1500)
  } catch {
    copiedIndex.value = null
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="target-controls-heading">
    <div class="ctrl-head">
      <h2 id="target-controls-heading" class="panel-title">{{ t('controls.title') }}</h2>
      <span :class="['status-label', `status-${state}`]">{{ runtimeLabel(state) }}</span>
    </div>

    <div class="target-list">
      <div v-for="(target, idx) in targets" :key="target.service" class="target-item">
        <div class="target-meta">
          <span class="target-label">{{ target.label }}</span>
          <span class="mono muted">
            {{ state === 'running' ? `${target.protocol.toUpperCase()} :${target.port}` : `${target.protocol.toUpperCase()} (dynamic)` }}
          </span>
        </div>
        <div v-if="state === 'running'" class="target-cmd-row">
          <code class="mono target-code">{{ target.resolvedEntrypoint }}</code>
          <button type="button" class="btn btn-sm" @click="copyTarget(target.resolvedEntrypoint, idx)">
            {{ copiedIndex === idx ? t('controls.copied') : t('controls.copy') }}
          </button>
        </div>
        <p v-else class="muted target-idle-note">{{ idlePortHint }}</p>
      </div>
    </div>

    <div class="btn-row">
      <button
        type="button"
        class="btn btn-primary"
        :disabled="isTransitioning || pendingAction !== null || state === 'running'"
        @click="runAction('start')"
      >
        {{ pendingAction === 'start' || state === 'starting' ? t('controls.starting') : t('controls.startLab') }}
      </button>
      <button
        type="button"
        class="btn"
        :disabled="isTransitioning || pendingAction !== null || state === 'idle'"
        @click="runAction('stop')"
      >
        {{ pendingAction === 'stop' || state === 'stopping' ? t('controls.stopping') : t('controls.stop') }}
      </button>
      <button
        type="button"
        class="btn"
        :disabled="isTransitioning || pendingAction !== null"
        @click="runAction('reset')"
      >
        {{ pendingAction === 'reset' ? t('controls.resetting') : t('controls.reset') }}
      </button>
      <button
        type="button"
        class="btn btn-danger"
        :disabled="isTransitioning || pendingAction !== null"
        @click="runAction('purge')"
      >
        {{ t('controls.purgeImage') }}
      </button>
    </div>

    <div v-if="displayedError" class="alert alert-error ctrl-alert" role="alert">
      <strong>{{ displayedError.code }}:</strong> {{ displayedError.message }}
      <div v-if="displayedError.hint" class="mono hint-text">{{ displayedError.hint }}</div>
      <ul v-if="displayedError.details?.length" class="violation-list">
        <li v-for="d in displayedError.details" :key="d">{{ d }}</li>
      </ul>
    </div>

    <div v-if="logs.length > 0" class="logs-wrap">
      <button type="button" class="btn btn-sm" :aria-expanded="showLogs" @click="showLogs = !showLogs">
        {{ showLogs ? t('controls.hideLogs') : t('controls.showLogs', { count: logs.length }) }}
      </button>
      <pre v-if="showLogs" class="code-block logs-box">{{ logs.join('\n') }}</pre>
    </div>
  </section>
</template>

<style scoped>
.ctrl-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.ctrl-head .panel-title {
  margin: 0;
}

.target-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin-bottom: 0.9rem;
}

.target-item {
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-sm);
  padding: 0.65rem 0.75rem;
  background: var(--bg-inset);
}

.target-meta {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.82rem;
  margin-bottom: 0.35rem;
}

.target-label {
  font-weight: 600;
}

.target-cmd-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.target-code {
  color: var(--accent-primary);
  font-size: 0.84rem;
  word-break: break-all;
}

.target-idle-note {
  margin: 0.25rem 0 0;
  font-size: 0.83rem;
}

.btn-row {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.ctrl-alert {
  margin-top: 0.85rem;
}

.hint-text {
  margin-top: 0.35rem;
  font-size: 0.82rem;
}

.violation-list {
  margin: 0.4rem 0 0;
  padding-left: 1.2rem;
  font-size: 0.84rem;
}

.logs-wrap {
  margin-top: 0.85rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

.logs-box {
  width: 100%;
  max-height: 220px;
  overflow-y: auto;
  margin: 0;
}
</style>
