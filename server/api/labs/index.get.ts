import { defineEventHandler } from 'h3'
import {
  LAB_DOMAINS,
  LAB_LEVELS,
  deriveTargetEntrypoint,
  localizeLab,
  type LabDomain,
  type LabLevel,
} from '../../../shared/labContract'
import type { ActiveLabInfo, DomainMatrix, LabSummaryItem, LabsIndexResponse } from '../../../shared/apiTypes'
import { aggregateContainerState, dockerManager, resolveLiveTargets, rewritePortReferences } from '../../utils/dockerManager'
import { discoverLabs } from '../../utils/labLoader'
import { resolveEventLocale } from '../../utils/locale'
import { progressStore } from '../../utils/progressStore'

function createEmptyMatrix(): DomainMatrix {
  const matrix = {} as DomainMatrix
  for (const domain of LAB_DOMAINS) {
    matrix[domain] = {} as Record<LabLevel, { total: number; solved: number }>
    for (const level of LAB_LEVELS) {
      matrix[domain][level] = { total: 0, solved: 0 }
    }
  }
  return matrix
}

export default defineEventHandler(async (event): Promise<LabsIndexResponse> => {
  const locale = resolveEventLocale(event)
  const discovered = discoverLabs()
  const progressMap = progressStore.readAll()
  const { containers, error: dockerError } = await dockerManager.listManagedContainers()

  const matrix = createEmptyMatrix()
  let activeLab: ActiveLabInfo | null = null

  const labs: LabSummaryItem[] = discovered.map((rawLab) => {
    const lab = localizeLab(rawLab, locale)
    const progress = progressStore.getOrDefault(lab, progressMap)
    const labContainers = containers.filter((c) => c.labId === lab.id)
    const runtimeState = dockerError ? 'idle' : aggregateContainerState(labContainers)

    matrix[lab.domain as LabDomain][lab.level as LabLevel].total += 1
    if (progress.status === 'solved') {
      matrix[lab.domain as LabDomain][lab.level as LabLevel].solved += 1
    }

    const isRunning = runtimeState === 'running'
    const targets = resolveLiveTargets(lab.targets, labContainers)
    const summary = rewritePortReferences(lab.summary, lab.targets, targets, isRunning)

    if ((runtimeState === 'running' || runtimeState === 'starting') && !activeLab) {
      activeLab = {
        id: lab.id,
        title: lab.title,
        entrypoint: targets[0]?.resolvedEntrypoint || '',
        project: labContainers[0]?.project || `hts-${lab.id}`,
        state: runtimeState,
      }
    }

    return {
      id: lab.id,
      title: lab.title,
      domain: lab.domain,
      level: lab.level,
      summary,
      targets,
      status: progress.status,
      hints_used: progress.hints_used,
      attempts: progress.attempts,
      started_at: progress.started_at,
      solved_at: progress.solved_at,
      runtime_state: runtimeState,
    }
  })

  return {
    labs,
    matrix,
    activeLab,
    dockerError,
  }
})
