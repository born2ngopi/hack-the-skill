import { createError, defineEventHandler, getRouterParam, setResponseStatus } from 'h3'
import { lintComposeFile } from '../../../../shared/composeLinter'
import { dockerManager } from '../../../utils/dockerManager'
import { getLabDir, loadLabById } from '../../../utils/labLoader'

export default defineEventHandler((event) => {
  const lab = loadLabById(getRouterParam(event, 'id'))
  const labDir = getLabDir(lab.id)

  const lint = lintComposeFile(labDir, lab.id)
  if (!lint.ok) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Compose Linter Failed',
      data: {
        code: 'linter_failed',
        message: 'Refused to reset lab because docker-compose.yml failed static security checks.',
        details: lint.violations,
      },
    })
  }

  const { accepted } = dockerManager.resetLabAsync(lab.id, labDir)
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

  setResponseStatus(event, 202)
  return { id: lab.id, state: 'starting' }
})
