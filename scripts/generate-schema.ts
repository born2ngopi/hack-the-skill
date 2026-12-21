import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { LabDefinitionSchema } from '../shared/labContract'

const rootDir = path.resolve(import.meta.dirname, '..')
const outDir = path.join(rootDir, 'schemas')
const outFile = path.join(outDir, 'lab.schema.json')

const jsonSchema = z.toJSONSchema(LabDefinitionSchema, {
  target: 'draft-2020-12',
})

fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(outFile, JSON.stringify(jsonSchema, null, 2) + '\n', 'utf8')
console.log(`Generated ${path.relative(rootDir, outFile)}`)
