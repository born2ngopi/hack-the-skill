import { defineEventHandler, getRouterParam } from 'h3'
import { loadLabById } from '../../../utils/labLoader'
import { progressStore } from '../../../utils/progressStore'

export default defineEventHandler(async (event) => {
  const lab = loadLabById(getRouterParam(event, 'id'))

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
