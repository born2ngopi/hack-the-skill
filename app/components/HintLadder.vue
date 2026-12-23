<script setup lang="ts">
import type { LabHint, ProgressStatus } from '../../shared/labContract'

const props = defineProps<{
  labId: string
  hints: LabHint[]
  hintsUsed: number
  totalHints: number
  status: ProgressStatus
}>()

const emit = defineEmits<{
  updated: []
}>()

const unlocking = ref(false)
const skipping = ref(false)
const confirmSkip = ref(false)
const hintError = ref('')
const { locale, t, hintTierLabel } = useLocale()

const nextTier = computed(() => (props.hintsUsed < props.totalHints ? props.hintsUsed + 1 : null))
const nextTierLabel = computed(() => {
  if (nextTier.value === 1) return t('hints.tierHeading', { tier: 1, label: hintTierLabel('Nudge') })
  if (nextTier.value === 2) return t('hints.tierHeading', { tier: 2, label: hintTierLabel('Direction') })
  if (nextTier.value === 3) return t('hints.tierHeading', { tier: 3, label: hintTierLabel('Method') })
  return ''
})

async function unlockNextHint() {
  if (!nextTier.value) return
  unlocking.value = true
  hintError.value = ''
  try {
    await $fetch(`/api/labs/${props.labId}/hints/${nextTier.value}`, {
      method: 'POST',
      query: { lang: locale.value },
    })
    emit('updated')
  } catch (err: unknown) {
    const e = err as { data?: { data?: { message?: string }; message?: string }; message?: string }
    hintError.value = e.data?.data?.message || e.data?.message || e.message || t('hints.unlockFailed')
  } finally {
    unlocking.value = false
  }
}

async function skipLab() {
  skipping.value = true
  hintError.value = ''
  try {
    await $fetch(`/api/labs/${props.labId}/skip`, {
      method: 'POST',
      query: { lang: locale.value },
    })
    confirmSkip.value = false
    emit('updated')
  } catch (err: unknown) {
    const e = err as { data?: { data?: { message?: string }; message?: string }; message?: string }
    hintError.value = e.data?.data?.message || e.data?.message || e.message || t('hints.skipFailed')
  } finally {
    skipping.value = false
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="hints-heading">
    <div class="hint-head">
      <h2 id="hints-heading" class="panel-title">{{ t('hints.title') }}</h2>
      <span class="mono muted">{{ hintsUsed }}/{{ totalHints }}</span>
    </div>

    <div v-if="hints.length === 0" class="muted empty-hints">
      {{ t('hints.empty') }}
    </div>

    <ol v-else class="hint-list">
      <li v-for="hint in hints" :key="hint.tier" class="hint-card">
        <div class="hint-tier mono">
          {{ t('hints.tierHeading', { tier: hint.tier, label: hintTierLabel(hint.label) }) }}
        </div>
        <p class="hint-text">{{ hint.text }}</p>
      </li>
    </ol>

    <div class="hint-actions">
      <button
        v-if="nextTier"
        type="button"
        class="btn"
        :disabled="unlocking"
        @click="unlockNextHint"
      >
        {{ unlocking ? t('hints.unlocking') : t('hints.unlockBtn', { tierLabel: nextTierLabel }) }}
      </button>

      <template v-if="status !== 'solved' && status !== 'skipped'">
        <button
          v-if="!confirmSkip"
          type="button"
          class="btn btn-sm"
          @click="confirmSkip = true"
        >
          {{ t('hints.skipAndReveal') }}
        </button>
        <div v-else class="confirm-row">
          <span class="muted">{{ t('hints.confirmPrompt') }}</span>
          <button type="button" class="btn btn-danger btn-sm" :disabled="skipping" @click="skipLab">
            {{ skipping ? t('hints.skipping') : t('hints.confirmSkip') }}
          </button>
          <button type="button" class="btn btn-sm" @click="confirmSkip = false">{{ t('hints.cancel') }}</button>
        </div>
      </template>
    </div>

    <div v-if="hintError" class="alert alert-error hint-err" role="alert">
      {{ hintError }}
    </div>
  </section>
</template>

<style scoped>
.hint-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}

.hint-head .panel-title {
  margin: 0;
}

.empty-hints {
  font-size: 0.9rem;
  margin-bottom: 0.85rem;
}

.hint-list {
  list-style: none;
  margin: 0 0 0.85rem;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.hint-card {
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-sm);
  padding: 0.7rem 0.8rem;
  background: var(--bg-inset);
}

.hint-tier {
  font-size: 0.8rem;
  color: var(--accent-primary);
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.hint-text {
  margin: 0;
  font-size: 0.9rem;
}

.hint-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
}

.confirm-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  font-size: 0.85rem;
}

.hint-err {
  margin-top: 0.75rem;
}
</style>
