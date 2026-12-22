import { z } from 'zod'

export const LAB_DOMAINS = [
  'recon-enumeration',
  'web-exploitation',
  'auth-access-control',
  'linux-privesc',
  'network-services',
  'forensics-crypto',
] as const

export type LabDomain = (typeof LAB_DOMAINS)[number]

export const DOMAIN_LABELS: Record<LabDomain, string> = {
  'recon-enumeration': 'Recon & Enumeration',
  'web-exploitation': 'Web Exploitation',
  'auth-access-control': 'Auth & Access Control',
  'linux-privesc': 'Linux PrivEsc',
  'network-services': 'Network & Services',
  'forensics-crypto': 'Forensics & Crypto',
}

export const LAB_LEVELS = [0, 1, 2, 3] as const
export type LabLevel = (typeof LAB_LEVELS)[number]

export const PROGRESS_STATUSES = ['not_started', 'in_progress', 'solved', 'skipped'] as const
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number]

export const LAB_ID_REGEX = /^[a-z0-9][a-z0-9-]{0,63}$/
export const BINARY_NAME_REGEX = /^[a-zA-Z0-9._-]+$/
export const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/

export const LabTargetSchema = z.object({
  service: z.string().min(1),
  label: z.string().min(1),
  protocol: z.enum(['http', 'https', 'ssh', 'tcp', 'udp']),
  port: z.number().int().min(18000).max(18999),
  entrypoint: z.string().min(1).optional(),
})

export const LabHintSchema = z.object({
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  label: z.enum(['Nudge', 'Direction', 'Method']),
  text: z.string().min(1),
})

export const LabToolSchema = z.object({
  name: z.string().min(1),
  binary: z.string().regex(BINARY_NAME_REGEX, 'Invalid binary name'),
  why: z.string().min(1),
  install_arch: z.string().min(1),
})

export const LabDebriefSchema = z.object({
  root_cause: z.string().min(1),
  defensive_fix: z.string().min(1),
  references: z.array(z.string().min(1)).default([]),
})

export const LabDefinitionSchema = z.object({
  id: z.string().regex(LAB_ID_REGEX, 'id must be lowercase kebab-case (max 64 chars)'),
  title: z.string().min(1).max(120),
  domain: z.enum(LAB_DOMAINS),
  level: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  summary: z.string().min(1),
  objectives: z.array(z.string().min(1)).min(1),
  targets: z.array(LabTargetSchema).min(1),
  flag_sha256: z.string().regex(SHA256_HEX_REGEX, 'flag_sha256 must be 64-char lowercase hex'),
  hints: z
    .tuple([LabHintSchema, LabHintSchema, LabHintSchema])
    .refine(
      ([h1, h2, h3]) => h1.tier === 1 && h2.tier === 2 && h3.tier === 3,
      'hints must be ordered sequentially with tiers 1, 2, 3',
    ),
  tools: z.array(LabToolSchema).default([]),
  debrief: LabDebriefSchema,
})

export type LabTarget = z.infer<typeof LabTargetSchema>
export type LabHint = z.infer<typeof LabHintSchema>
export type LabTool = z.infer<typeof LabToolSchema>
export type LabDebrief = z.infer<typeof LabDebriefSchema>
export type LabDefinition = z.infer<typeof LabDefinitionSchema>

export interface ProgressRecord {
  lab_id: string
  domain: LabDomain
  level: LabLevel
  status: ProgressStatus
  hints_used: number
  attempts: number
  started_at: string
  solved_at: string
}

export function deriveTargetEntrypoint(target: LabTarget): string {
  if (target.entrypoint) return target.entrypoint
  if (target.protocol === 'http' || target.protocol === 'https') {
    return `${target.protocol}://127.0.0.1:${target.port}`
  }
  if (target.protocol === 'ssh') {
    return `ssh -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -p ${target.port} learner@127.0.0.1`
  }
  return `127.0.0.1:${target.port}`
}
