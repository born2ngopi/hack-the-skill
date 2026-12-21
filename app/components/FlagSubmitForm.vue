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
const feedback = ref<{ type: 'success' | 'error'; text: string } | null>(null)

async function submitFlag() {
  const trimmed = flagInput.value.trim()
  if (!trimmed) {
    feedback.value = { type: 'error', text: 'Enter a flag before submitting.' }
    return
  }
  submitting.value = true
  feedback.value = null
  try {
    const res = await $fetch<SubmitFlagResponse>(`/api/labs/${props.labId}/submit`, {
      method: 'POST',
      body: { flag: trimmed },
    })
    if (res.correct) {
      feedback.value = { type: 'success', text: 'Flag verified. Defensive debrief unlocked below.' }
      flagInput.value = ''
    } else {
      feedback.value = { type: 'error', text: `Incorrect flag (Attempt #${res.attempts}).` }
    }
    emit('submitted', res)
  } catch (err: unknown) {
    const e = err as { data?: { data?: { message?: string }; message?: string }; message?: string }
    feedback.value = {
      type: 'error',
      text: e.data?.data?.message || e.data?.message || e.message || 'Submission failed.',
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="flag-heading">
    <div class="flag-head">
      <h2 id="flag-heading" class="panel-title">Submit Flag</h2>
      <span class="mono muted attempts-label">Attempts: {{ attempts }}</span>
    </div>

    <form class="flag-form" @submit.prevent="submitFlag">
      <label for="flag-input" class="field-label">Flag value (format: HTS{...})</label>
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
        {{ submitting ? 'Verifying...' : status === 'solved' ? 'Re-verify Flag' : 'Verify Flag' }}
      </button>
    </form>

    <div
      v-if="feedback"
      :class="['alert', feedback.type === 'success' ? 'alert-success' : 'alert-error', 'flag-feedback']"
      role="status"
      aria-live="polite"
    >
      {{ feedback.text }}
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
