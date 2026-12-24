import http from 'node:http'
import { loadConfig } from './config/env.js'
import { AreaRepository } from './services/areaRepository.js'
import { ResponseCache } from './services/responseCache.js'
import { ScoringService } from './services/scoringService.js'
import { createApp } from './app.js'

const config = loadConfig()
const repository = new AreaRepository({
  supabaseUrl: config.supabaseUrl,
  supabaseAnonKey: config.supabaseAnonKey,
})
const cache = new ResponseCache({ ttlMs: config.geojsonCacheTtlMs })
const scoringService = new ScoringService()

const server = http.createServer(
  createApp({
    repository,
    scoringService,
    cache,
    defaultSimplifyTolerance: config.defaultSimplifyTolerance,
  })
)

server.listen(config.port, config.host, () => {
  console.log(`[TV4 Backend] Running at http://${config.host}:${config.port}`)
  console.log(
    `[TV4 Backend] Supabase mode: ${repository.useSupabase ? 'enabled (read-only)' : 'fallback sample data'}`
  )
  console.log(
    `[TV4 Backend] GeoJSON cache TTL: ${config.geojsonCacheTtlMs}ms | Default simplify tolerance: ${config.defaultSimplifyTolerance}`
  )
})
