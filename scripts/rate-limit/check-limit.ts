import { createClient } from 'redis'
import fs from 'node:fs'
import path from 'node:path'
import YAML from 'yaml'

type Policy = {
  version: number | string
  defaults?: {
    retry_after_seconds?: number
    window_ttl_seconds?: number
  }
  models: Record<string, {
    rps: number
    rpm: number
    concurrent: number
    daily_cost_usd: number
    reset: 'second' | 'minute'
  }>
}

const POLICY_PATH = path.resolve('config/rate-limits.yaml')
const LUA_PATH = path.resolve('scripts/rate-limit/token-bucket.lua')

const client = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' })

async function loadPolicy(): Promise<Policy> {
  const raw = fs.readFileSync(POLICY_PATH, 'utf8')
  return YAML.parse(raw) as Policy
}

async function loadScript(): Promise<string> {
  return fs.readFileSync(LUA_PATH, 'utf8')
}

type CheckInput = {
  model: string
  costIncrement: number
  nowMs?: number
}

/**
 * Example limiter call. Wire this into your gateway middleware.
 */
export async function checkLimit(input: CheckInput) {
  const policy = await loadPolicy()
  const cfg = policy.models[input.model]
  if (!cfg) throw new Error(`Model "${input.model}" missing in policy`)

  const lua = await loadScript()
  const scriptSha = await client.scriptLoad(lua)

  const nowMs = input.nowMs ?? Date.now()
  const bucketKey = `rl:${input.model}:rps`
  const costKey = `cost:${input.model}:${new Date().toISOString().slice(0, 10)}`

  const result = await client.evalSha(
    scriptSha,
    {
      keys: [bucketKey, costKey],
      arguments: [
        cfg.rps,                  // capacity
        cfg.rps,                  // refill tokens per interval
        1000,                     // intervalMs (1s)
        input.costIncrement,      // cost increment
        cfg.daily_cost_usd,       // cost limit
        policy.defaults?.window_ttl_seconds || 86400, // ttlSec
        nowMs,                    // nowMs
      ],
    },
  ) as [number, number, number, number?, string]

  const [allowed, remaining, ts, cost, reason] = result
  return {
    allowed: allowed === 1,
    remaining,
    ts,
    cost,
    reason,
    retryAfter: allowed === 1 ? 0 : (policy.defaults?.retry_after_seconds || 30),
    policyVersion: policy.version,
  }
}

async function main() {
  await client.connect()
  const out = await checkLimit({ model: process.argv[2] || 'gemini-pro', costIncrement: 0.01 })
  console.log(out)
  await client.quit()
}

if (require.main === module) {
  main().catch(err => {
    console.error(err)
    process.exit(1)
  })
}
