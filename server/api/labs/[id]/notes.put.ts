import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { loadLabById } from '../../../utils/labLoader'
import { MAX_NOTES_BYTES, progressStore } from '../../../utils/progressStore'

export default defineEventHandler(async (event) => {
  const lab = loadLabById(getRouterParam(event, 'id'))
  const body = (await readBody(event)) as { content?: unknown } | null
  const content = typeof body?.content === 'string' ? body.content : ''

  if (Buffer.byteLength(content, 'utf8') > MAX_NOTES_BYTES) {
    throw createError({
      statusCode: 413,
      statusMessage: 'Notes too large',
      data: {
        code: 'notes_too_large',
        message: 'Notes must be 256 KiB or smaller.',
      },
    })
  }

  await progressStore.writeNotes(lab.id, content)
  return { ok: true, bytes: Buffer.byteLength(content, 'utf8') }
})
