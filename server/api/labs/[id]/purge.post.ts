import { createError, defineEventHandler, getRouterParam, setResponseStatus } from 'h3'
import { dockerManager } from '../../../utils/dockerManager'
import { getLabDir, loadLabById } from '../../../utils/labLoader'

export default defineEventHandler((event) => {
  const lab = loadLabById(getRouterParam(event, 'id'))
  const labDir = getLabDir(lab.id)

  const { accepted } = dockerManager.purgeLabAsync(lab.id, labDir)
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
  return { id: lab.id, state: 'stopping' }
})
