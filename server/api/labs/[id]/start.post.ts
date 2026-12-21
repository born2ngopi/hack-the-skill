import { createError, defineEventHandler, getRouterParam, setResponseStatus } from 'h3'
import { lintComposeFile } from '../../../../shared/composeLinter'
import { dockerManager } from '../../../utils/dockerManager'
import { getLabDir, loadLabById } from '../../../utils/labLoader'
import { progressStore } from '../../../utils/progressStore'

export default defineEventHandler(async (event) => {
  const lab = loadLabById(getRouterParam(event, 'id'))
  const labDir = getLabDir(lab.id)

  const lint = lintComposeFile(labDir, lab.id)
  if (!lint.ok) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Compose Linter Failed',
      data: {
        code: 'linter_failed',
        message: 'Refused to start lab because docker-compose.yml failed static security checks.',
        details: lint.violations,
      },
    })
  }

  const { accepted } = dockerManager.startLabAsync(lab.id, labDir)
  if (!accepted) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Lifecycle Busy',
      data: {
        code: 'lifecycle_busy',
        message: 'Another container lifecycle operation is currently in progress.',
      },
    })
  }

  await progressStore.updateLab(lab, (rec) => {
    const now = new Date().toISOString()
    return {
      ...rec,
      status: rec.status === 'solved' ? 'solved' : 'in_progress',
      started_at: rec.started_at || now,
    }
  })

  setResponseStatus(event, 202)
  return { id: lab.id, state: 'starting' }
})
