import { defineEventHandler, getRouterParam } from 'h3'
import { localizeLab } from '../../../../shared/labContract'
import { loadLabById } from '../../../utils/labLoader'
import { resolveEventLocale } from '../../../utils/locale'
import { progressStore } from '../../../utils/progressStore'

export default defineEventHandler(async (event) => {
  const locale = resolveEventLocale(event)
  const lab = localizeLab(loadLabById(getRouterParam(event, 'id')), locale)

  const updated = await progressStore.updateLab(lab, (rec) => ({
    ...rec,
    started_at: rec.started_at || new Date().toISOString(),
    status: rec.status === 'solved' ? 'solved' : 'skipped',
  }))

  return {
    status: updated.status,
    debrief: lab.debrief,
  }
})
