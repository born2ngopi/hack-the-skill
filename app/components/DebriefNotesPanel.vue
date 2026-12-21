<script setup lang="ts">
import type { LabDebrief } from '../../shared/labContract'

const props = defineProps<{
  labId: string
  debrief: LabDebrief | null
  initialNotes: string
}>()

const notesText = ref(props.initialNotes)
const saving = ref(false)
const saveFeedback = ref<{ type: 'success' | 'error'; text: string } | null>(null)

watch(
  () => props.initialNotes,
  (val) => {
    notesText.value = val
  },
)

async function saveNotes() {
  saving.value = true
  saveFeedback.value = null
  try {
    await $fetch(`/api/labs/${props.labId}/notes`, {
      method: 'PUT',
      body: { content: notesText.value },
    })
    saveFeedback.value = { type: 'success', text: `Saved to data/notes/${props.labId}.md` }
  } catch (err: unknown) {
    const e = err as { data?: { data?: { message?: string }; message?: string }; message?: string }
    saveFeedback.value = {
      type: 'error',
      text: e.data?.data?.message || e.data?.message || e.message || 'Failed to save notes.',
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="debrief-heading">
    <h2 id="debrief-heading" class="panel-title">Defensive Debrief &amp; Study Notes</h2>

    <div v-if="debrief" class="debrief-body">
      <div class="debrief-block">
        <h3 class="sub-heading">Root Cause (Offensive View)</h3>
        <p>{{ debrief.root_cause }}</p>
      </div>
      <div class="debrief-block">
        <h3 class="sub-heading">Production Remediation (Defensive Fix)</h3>
        <p>{{ debrief.defensive_fix }}</p>
      </div>
      <div v-if="debrief.references.length > 0" class="debrief-block">
        <h3 class="sub-heading">References</h3>
        <ul class="ref-list">
          <li v-for="refItem in debrief.references" :key="refItem">{{ refItem }}</li>
        </ul>
      </div>
    </div>
    <p v-else class="muted locked-note">
      Solve the lab (or skip it) to unlock the root cause analysis and defensive production fix.
    </p>

    <div class="notes-section">
      <label for="lab-notes" class="sub-heading">Personal Markdown Notes (data/notes/{{ labId }}.md)</label>
      <textarea
        id="lab-notes"
        v-model="notesText"
        class="textarea"
        placeholder="Record commands, payloads, and takeaways..."
      />
      <div class="notes-actions">
        <button type="button" class="btn" :disabled="saving" @click="saveNotes">
          {{ saving ? 'Saving...' : 'Save Notes' }}
        </button>
        <span
          v-if="saveFeedback"
          :class="['save-msg', saveFeedback.type === 'success' ? 'msg-ok' : 'msg-err']"
          role="status"
          aria-live="polite"
        >
          {{ saveFeedback.text }}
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
  color: var(--accent-amber);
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
