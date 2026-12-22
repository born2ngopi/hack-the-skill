import crypto from 'node:crypto'
import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { localizeLab } from '../../../../shared/labContract'
import type { SubmitFlagResponse } from '../../../../shared/apiTypes'
import { loadLabById } from '../../../utils/labLoader'
import { resolveEventLocale } from '../../../utils/locale'
import { progressStore } from '../../../utils/progressStore'

export default defineEventHandler(async (event): Promise<SubmitFlagResponse> => {
  const locale = resolveEventLocale(event)
  const lab = localizeLab(loadLabById(getRouterParam(event, 'id')), locale)
  const body = (await readBody(event)) as { flag?: unknown } | null
  const rawFlag = typeof body?.flag === 'string' ? body.flag.trim() : ''

  if (!rawFlag) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Flag required',
      data: {
        code: 'internal_error',
        message: 'Submit a non-empty flag string.',
      },
    })
  }

  const digest = crypto.createHash('sha256').update(rawFlag, 'utf8').digest('hex')
  const expectedBuf = Buffer.from(lab.flag_sha256, 'hex')
  const actualBuf = Buffer.from(digest, 'hex')
  const isMatch = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf)

  const updated = await progressStore.updateLab(lab, (rec) => {
    const now = new Date().toISOString()
    return {
      ...rec,
      attempts: rec.attempts + 1,
      started_at: rec.started_at || now,
      status: isMatch ? 'solved' : rec.status === 'not_started' ? 'in_progress' : rec.status,
      solved_at: isMatch ? rec.solved_at || now : rec.solved_at,
    }
  })

  return {
    correct: isMatch,
    attempts: updated.attempts,
    status: updated.status,
    solved_at: updated.solved_at,
    debrief: updated.status === 'solved' || updated.status === 'skipped' ? lab.debrief : null,
  }
})
