import type { LabDebrief, LabDomain, LabHint, LabLevel, LabTarget, LabTool, ProgressStatus } from './labContract'

export type RuntimeState = 'idle' | 'building' | 'starting' | 'running' | 'stopping' | 'error'

export interface ApiErrorData {
  code:
    | 'invalid_lab_id'
    | 'lab_not_found'
    | 'linter_failed'
    | 'lifecycle_busy'
    | 'docker_unavailable'
    | 'docker_permission_denied'
    | 'port_in_use'
    | 'invalid_hint_tier'
    | 'notes_too_large'
    | 'forbidden_origin'
    | 'internal_error'
  message: string
  hint?: string
  details?: string[]
}

export interface ToolAvailability extends LabTool {
  installed: boolean
}

export interface LabSummaryItem {
  id: string
  title: string
  domain: LabDomain
  level: LabLevel
  summary: string
  targets: Array<LabTarget & { resolvedEntrypoint: string }>
  status: ProgressStatus
  hints_used: number
  attempts: number
  started_at: string
  solved_at: string
  runtime_state: RuntimeState
}

export interface DomainMatrixCell {
  total: number
  solved: number
}

export type DomainMatrix = Record<LabDomain, Record<LabLevel, DomainMatrixCell>>

export interface ActiveLabInfo {
  id: string
  title: string
  entrypoint: string
  project: string
  state: RuntimeState
}

export interface LabsIndexResponse {
  labs: LabSummaryItem[]
  matrix: DomainMatrix
  activeLab: ActiveLabInfo | null
  dockerError: ApiErrorData | null
}

export interface LabDetailResponse {
  id: string
  title: string
  domain: LabDomain
  level: LabLevel
  summary: string
  objectives: string[]
  targets: Array<LabTarget & { resolvedEntrypoint: string }>
  status: ProgressStatus
  hints_used: number
  attempts: number
  started_at: string
  solved_at: string
  runtime_state: RuntimeState
  runtime_error: ApiErrorData | null
  logs: string[]
  hints: LabHint[]
  total_hints: number
  tools: ToolAvailability[]
  debrief: LabDebrief | null
  notes: string
}

export interface LabStatusResponse {
  id: string
  state: RuntimeState
  error: ApiErrorData | null
  logs: string[]
}

export interface SubmitFlagResponse {
  correct: boolean
  attempts: number
  status: ProgressStatus
  solved_at: string
  debrief: LabDebrief | null
}
