import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_ENV_PATH = path.resolve(__dirname, '../../.env')

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {}
  const content = fs.readFileSync(filePath, 'utf8')
  const parsed = {}
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIdx = line.indexOf('=')
    if (eqIdx <= 0) continue
    const key = line.slice(0, eqIdx).trim()
    let value = line.slice(eqIdx + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    parsed[key] = value
  }
  return parsed
}

function toPositiveNumber(raw, fallback) {
  const num = Number(raw)
  return Number.isFinite(num) && num >= 0 ? num : fallback
}

export function loadConfig(envFilePath = DEFAULT_ENV_PATH) {
  const fileVars = parseEnvFile(envFilePath)
  const get = (key) => (process.env[key] !== undefined ? process.env[key] : fileVars[key])

  const supabaseUrl = (get('SUPABASE_URL') || get('VITE_SUPABASE_URL') || '').trim()
  const supabaseAnonKey = (get('SUPABASE_ANON_KEY') || get('VITE_SUPABASE_ANON_KEY') || '').trim()

  return {
    port: Number(get('PORT')) || 3001,
    host: get('HOST') || '127.0.0.1',
    supabaseUrl,
    supabaseAnonKey,
    geojsonCacheTtlMs: toPositiveNumber(get('GEOJSON_CACHE_TTL_MS'), 300000),
    defaultSimplifyTolerance: toPositiveNumber(get('GEOJSON_SIMPLIFY_TOLERANCE'), 0.0005),
  }
}
