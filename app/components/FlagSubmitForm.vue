<script setup lang="ts">
import type { ProgressStatus } from '../../shared/labContract'
import type { SubmitFlagResponse } from '../../shared/apiTypes'

const props = defineProps<{
  labId: string
  status: ProgressStatus
  attempts: number
}>()

const emit = defineEmits<{
  submitted: [res: SubmitFlagResponse]
}>()

const flagInput = ref('')
const submitting = ref(false)
const feedbackState = ref<
  | { type: 'error'; kind: 'empty' }
  | { type: 'success'; kind: 'verified' }
  | { type: 'error'; kind: 'incorrect'; attempts: number }
  | { type: 'error'; kind: 'custom'; message?: string }
  | null
>(null)
const { locale, t } = useLocale()

const feedbackText = computed(() => {
  const fb = feedbackState.value
  if (!fb) return ''
  if (fb.kind === 'empty') return t('flag.emptyError')
  if (fb.kind === 'verified') return t('flag.verifiedSuccess')
  if (fb.kind === 'incorrect') return t('flag.incorrectError', { count: fb.attempts })
  return fb.message || t('flag.submitFailed')
})

async function submitFlag() {
  const trimmed = flagInput.value.trim()
  if (!trimmed) {
    feedbackState.value = { type: 'error', kind: 'empty' }
    return
  }
  submitting.value = true
  feedbackState.value = null
  try {
    const res = await $fetch<SubmitFlagResponse>(`/api/labs/${props.labId}/submit`, {
      method: 'POST',
      query: { lang: locale.value },
      body: { flag: trimmed },
    })
    if (res.correct) {
      feedbackState.value = { type: 'success', kind: 'verified' }
      flagInput.value = ''
    } else {
      feedbackState.value = { type: 'error', kind: 'incorrect', attempts: res.attempts }
    }
    emit('submitted', res)
  } catch (err: unknown) {
    const e = err as { data?: { data?: { message?: string }; message?: string }; message?: string }
    feedbackState.value = {
      type: 'error',
      kind: 'custom',
      message: e.data?.data?.message || e.data?.message || e.message,
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="flag-heading">
    <div class="flag-head">
      <h2 id="flag-heading" class="panel-title">{{ t('flag.title') }}</h2>
      <span class="mono muted attempts-label">{{ t('flag.attempts', { count: attempts }) }}</span>
    </div>

    <form class="flag-form" @submit.prevent="submitFlag">
      <label for="flag-input" class="field-label">{{ t('flag.fieldLabel') }}</label>
      <input
        id="flag-input"
        v-model="flagInput"
        type="text"
        class="input mono"
        placeholder="HTS{...}"
        autocomplete="off"
        :disabled="submitting"
      />
      <button type="submit" class="btn btn-primary" :disabled="submitting">
        {{ submitting ? t('flag.verifying') : status === 'solved' ? t('flag.reverify') : t('flag.verify') }}
      </button>
    </form>

    <div
      v-if="feedbackState"
      :class="['alert', feedbackState.type === 'success' ? 'alert-success' : 'alert-error', 'flag-feedback']"
      role="status"
      aria-live="polite"
    >
      {{ feedbackText }}
    </div>
  </section>
</template>

<style scoped>
.flag-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.flag-head .panel-title {
  margin: 0;
}

.attempts-label {
  font-size: 0.82rem;
}

.flag-form {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.field-label {
  font-size: 0.84rem;
  color: var(--text-muted);
  font-weight: 600;
}

.flag-feedback {
  margin-top: 0.75rem;
}
</style>
