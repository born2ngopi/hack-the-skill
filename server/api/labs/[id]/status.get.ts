import { defineEventHandler, getRouterParam } from 'h3'
import type { LabStatusResponse } from '../../../../shared/apiTypes'
import { dockerManager } from '../../../utils/dockerManager'
import { loadLabById } from '../../../utils/labLoader'

export default defineEventHandler(async (event): Promise<LabStatusResponse> => {
  const lab = loadLabById(getRouterParam(event, 'id'))
  const status = await dockerManager.getReconciledLabState(lab.id)
  return {
    id: lab.id,
    state: status.state,
    error: status.error,
    logs: status.logs,
  }
})
