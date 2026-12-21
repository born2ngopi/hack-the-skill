import { createError, defineEventHandler } from 'h3'
import type { ApiErrorData } from '../../../shared/apiTypes'
import { dockerManager } from '../../utils/dockerManager'

export default defineEventHandler(async () => {
  try {
    const result = await dockerManager.stopAllSync()
    return { ok: true, stoppedProjects: result.stoppedProjects }
  } catch (err) {
    const e = err as Error & { code?: string; apiError?: ApiErrorData }
    if (e.code === 'lifecycle_busy') {
      throw createError({
        statusCode: 409,
        statusMessage: 'Lifecycle Busy',
        data: {
          code: 'lifecycle_busy',
          message: 'Another container lifecycle operation is currently in progress.',
        },
      })
    }
    throw createError({
      statusCode: 503,
      statusMessage: 'Docker Error',
      data: e.apiError || {
        code: 'docker_unavailable',
        message: e.message || 'Failed to stop managed containers.',
      },
    })
  }
})
