import { defineEventHandler, getRouterParam } from 'h3'
import { deriveTargetEntrypoint, localizeLab } from '../../../../shared/labContract'
import type { LabDetailResponse } from '../../../../shared/apiTypes'
import { dockerManager, resolveLiveTargets, rewritePortReferences } from '../../../utils/dockerManager'
import { loadLabById } from '../../../utils/labLoader'
import { resolveEventLocale } from '../../../utils/locale'
import { progressStore } from '../../../utils/progressStore'
import { checkLabTools } from '../../../utils/toolChecker'

export default defineEventHandler(async (event): Promise<LabDetailResponse> => {
  const id = getRouterParam(event, 'id')
  const locale = resolveEventLocale(event)
  const lab = localizeLab(loadLabById(id), locale)
  const progress = progressStore.getOrDefault(lab)
  const [runtime, tools] = await Promise.all([
    dockerManager.getReconciledLabState(lab.id),
    checkLabTools(lab.tools),
  ])

  const debriefUnlocked = progress.status === 'solved' || progress.status === 'skipped'
  const isRunning = runtime.state === 'running'
  const liveTargets = resolveLiveTargets(lab.targets, runtime.containers)
  const revealedHints = lab.hints
    .filter((h) => h.tier <= progress.hints_used)
    .map((h) => ({
      ...h,
      text: rewritePortReferences(h.text, lab.targets, liveTargets, isRunning),
    }))
  const notes = progressStore.readNotes(lab.id)

  return {
    id: lab.id,
    title: lab.title,
    domain: lab.domain,
    level: lab.level,
    summary: rewritePortReferences(lab.summary, lab.targets, liveTargets, isRunning),
    objectives: lab.objectives.map((obj) => rewritePortReferences(obj, lab.targets, liveTargets, isRunning)),
    targets: liveTargets,
    status: progress.status,
    hints_used: progress.hints_used,
    attempts: progress.attempts,
    started_at: progress.started_at,
    solved_at: progress.solved_at,
    runtime_state: runtime.state,
    runtime_error: runtime.error,
    logs: runtime.logs,
    hints: revealedHints,
    total_hints: lab.hints.length,
    tools,
    debrief: debriefUnlocked ? lab.debrief : null,
    notes,
  }
})
