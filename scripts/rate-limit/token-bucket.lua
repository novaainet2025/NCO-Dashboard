-- Redis Lua script: token bucket + cost cap
-- KEYS[1]: bucket key (e.g., rl:gemini-pro:rps)
-- KEYS[2]: cost key (e.g., cost:gemini-pro:2025-01-25)
-- ARGV: capacity, refillTokens, intervalMs, costIncrement, costLimit, ttlSec, nowMs

local bucketKey = KEYS[1]
local costKey = KEYS[2]

local capacity       = tonumber(ARGV[1])
local refillTokens   = tonumber(ARGV[2])
local intervalMs     = tonumber(ARGV[3])
local costIncrement  = tonumber(ARGV[4])
local costLimit      = tonumber(ARGV[5])
local ttlSec         = tonumber(ARGV[6])
local nowMs          = tonumber(ARGV[7])

-- tokens/ts stored as a hash for clarity
local data = redis.call('HMGET', bucketKey, 'tokens', 'ts')
local tokens = tonumber(data[1]) or capacity
local ts     = tonumber(data[2]) or nowMs

-- refill based on elapsed time
local elapsed = math.max(0, nowMs - ts)
local add = math.floor(elapsed / intervalMs) * refillTokens
if add > 0 then
  tokens = math.min(capacity, tokens + add)
  ts = ts + math.floor(elapsed / intervalMs) * intervalMs
end

-- deny if no tokens
if tokens < 1 then
  redis.call('HMSET', bucketKey, 'tokens', tokens, 'ts', ts)
  redis.call('PEXPIRE', bucketKey, ttlSec * 1000)
  return {0, tokens, ts, nil, 'no_tokens'}
end

-- consume
tokens = tokens - 1
redis.call('HMSET', bucketKey, 'tokens', tokens, 'ts', nowMs)
redis.call('PEXPIRE', bucketKey, ttlSec * 1000)

-- cost tracking
local cost = redis.call('INCRBYFLOAT', costKey, costIncrement)
if cost == costIncrement then
  redis.call('EXPIRE', costKey, ttlSec)
end

if cost > costLimit then
  return {0, tokens, nowMs, cost, 'cost_limit'}
end

return {1, tokens, nowMs, cost, 'ok'}
