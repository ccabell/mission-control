import { afterEach, describe, expect, it, vi } from 'vitest'
import { runtimeDiscoveryEnabled } from '../runtime-discovery-policy'

afterEach(() => vi.unstubAllEnvs())

describe('runtime discovery opt-out', () => {
  it('keeps integrations enabled by default', () => {
    vi.stubEnv('MC_DISABLED_RUNTIMES', '')
    expect(runtimeDiscoveryEnabled('hermes')).toBe(true)
  })

  it('matches complete names and preserves other runtimes', () => {
    vi.stubEnv('MC_DISABLED_RUNTIMES', ' Hermes, OPENCLAW, , ')
    expect(runtimeDiscoveryEnabled('hermes')).toBe(false)
    expect(runtimeDiscoveryEnabled('openclaw')).toBe(false)
    expect(runtimeDiscoveryEnabled('claude')).toBe(true)
    expect(runtimeDiscoveryEnabled('codex')).toBe(true)
    expect(runtimeDiscoveryEnabled('her')).toBe(true)
  })
})
