<script setup lang="ts">
import type { LabDebrief } from '../../shared/labContract'

const props = defineProps<{
  labId: string
  debrief: LabDebrief | null
  initialNotes: string
}>()

const notesText = ref(props.initialNotes)
const saving = ref(false)
const saveFeedbackState = ref<{ type: 'success' } | { type: 'error'; message?: string } | null>(null)
const { t } = useLocale()

const saveFeedbackText = computed(() => {
  const fb = saveFeedbackState.value
  if (!fb) return ''
  if (fb.type === 'success') return t('debrief.savedTo', { id: props.labId })
  return fb.message || t('debrief.saveFailed')
})

watch(
  () => props.initialNotes,
  (val) => {
    notesText.value = val
  },
)

async function saveNotes() {
  saving.value = true
  saveFeedbackState.value = null
  try {
    await $fetch(`/api/labs/${props.labId}/notes`, {
      method: 'PUT',
      body: { content: notesText.value },
    })
    saveFeedbackState.value = { type: 'success' }
  } catch (err: unknown) {
    const e = err as { data?: { data?: { message?: string }; message?: string }; message?: string }
    saveFeedbackState.value = {
      type: 'error',
      message: e.data?.data?.message || e.data?.message || e.message,
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="debrief-heading">
    <h2 id="debrief-heading" class="panel-title">{{ t('debrief.title') }}</h2>

    <div v-if="debrief" class="debrief-body">
      <div class="debrief-block">
        <h3 class="sub-heading">{{ t('debrief.rootCause') }}</h3>
        <p>{{ debrief.root_cause }}</p>
      </div>
      <div class="debrief-block">
        <h3 class="sub-heading">{{ t('debrief.remediation') }}</h3>
        <p>{{ debrief.defensive_fix }}</p>
      </div>
      <div v-if="debrief.references.length > 0" class="debrief-block">
        <h3 class="sub-heading">{{ t('debrief.references') }}</h3>
        <ul class="ref-list">
          <li v-for="refItem in debrief.references" :key="refItem">{{ refItem }}</li>
        </ul>
      </div>
    </div>
    <p v-else class="muted locked-note">
      {{ t('debrief.locked') }}
    </p>

    <div class="notes-section">
      <label for="lab-notes" class="sub-heading">{{ t('debrief.notesLabel', { id: labId }) }}</label>
      <textarea
        id="lab-notes"
        v-model="notesText"
        class="textarea"
        :placeholder="t('debrief.notesPlaceholder')"
      />
      <div class="notes-actions">
        <button type="button" class="btn" :disabled="saving" @click="saveNotes">
          {{ saving ? t('debrief.saving') : t('debrief.saveNotes') }}
        </button>
        <span
          v-if="saveFeedbackState"
          :class="['save-msg', saveFeedbackState.type === 'success' ? 'msg-ok' : 'msg-err']"
          role="status"
          aria-live="polite"
        >
          {{ saveFeedbackText }}
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.debrief-body {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--border-hairline);
  margin-bottom: 1rem;
}

.debrief-block p {
  margin: 0.25rem 0 0;
  font-size: 0.92rem;
}

.sub-heading {
  display: block;
  margin: 0;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--accent-primary);
}

.ref-list {
  margin: 0.3rem 0 0;
  padding-left: 1.2rem;
  font-size: 0.88rem;
  color: var(--text-muted);
}

.locked-note {
  margin: 0 0 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--border-hairline);
  font-size: 0.9rem;
}

.notes-section {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.notes-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.save-msg {
  font-size: 0.85rem;
}

.msg-ok {
  color: var(--status-solved);
}

.msg-err {
  color: var(--status-error);
}
</style>
