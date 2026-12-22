import { createError, defineEventHandler, getRouterParam } from 'h3'
import { localizeLab } from '../../../../../shared/labContract'
import { loadLabById } from '../../../../utils/labLoader'
import { resolveEventLocale } from '../../../../utils/locale'
import { progressStore } from '../../../../utils/progressStore'

export default defineEventHandler(async (event) => {
  const locale = resolveEventLocale(event)
  const lab = localizeLab(loadLabById(getRouterParam(event, 'id')), locale)
  const tierNum = Number(getRouterParam(event, 'tier'))

  if (!Number.isInteger(tierNum) || tierNum < 1 || tierNum > 3) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid hint tier',
      data: {
        code: 'invalid_hint_tier',
        message: 'Hint tier must be 1, 2, or 3.',
      },
    })
  }

  const current = progressStore.getOrDefault(lab)
  if (tierNum > current.hints_used + 1) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Hint tier locked',
      data: {
        code: 'invalid_hint_tier',
        message: `Unlock Tier ${current.hints_used + 1} before requesting Tier ${tierNum}.`,
      },
    })
  }

  const updated = await progressStore.updateLab(lab, (rec) => ({
    ...rec,
    status: rec.status === 'not_started' ? 'in_progress' : rec.status,
    started_at: rec.started_at || new Date().toISOString(),
    hints_used: Math.max(rec.hints_used, tierNum),
  }))

  const hint = lab.hints.find((h) => h.tier === tierNum)!
  return {
    hint,
    hints_used: updated.hints_used,
  }
})
