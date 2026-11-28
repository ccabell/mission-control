import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllEnvs())

vi.mock('@/lib/hermes-sessions', () => ({
  isHermesInstalled: vi.fn(() => false),
  isHermesGatewayRunning: vi.fn(() => false),
  clearHermesDetectionCache: vi.fn(),
}))

vi.mock('@/lib/opencode-sessions', () => ({
  isOpenCodeInstalled: vi.fn(() => true),
  getOpenCodeVersion: vi.fn(() => '1.4.3'),
  scanOpenCodeSessions: vi.fn(() => [{ isActive: true }]),
}))

vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }))
vi.mock('@/lib/config', () => ({ config: { openclawConfigPath: '', openclawBin: 'openclaw', gatewayHost: '127.0.0.1', gatewayPort: 18789, homeDir: '/tmp', dataDir: '/tmp' } }))

describe('detectRuntime(opencode)', () => {
  it('excludes disabled integrations without invoking their detectors', async () => {
    vi.stubEnv('MC_DISABLED_RUNTIMES', 'hermes,openclaw,claude,codex')
    const { detectAllRuntimes } = await import('@/lib/agent-runtimes')
    const { isHermesInstalled } = await import('@/lib/hermes-sessions')
    vi.mocked(isHermesInstalled).mockClear()
    expect(detectAllRuntimes().map(runtime => runtime.id)).toEqual(['opencode'])
    expect(isHermesInstalled).not.toHaveBeenCalled()
  })

  it('does not infer OpenClaw gateway health from installation', async () => {
    vi.stubEnv('MC_DISABLE_RUNTIME_SCAN', '')
    vi.stubEnv('MC_DISABLED_RUNTIMES', '')
    const { detectRuntime } = await import('@/lib/agent-runtimes')
    expect(detectRuntime('openclaw')).toMatchObject({ running: false, runningChecked: false })
  })
  it('reports OpenCode as installed and running when active sessions exist', async () => {
    const { detectRuntime } = await import('@/lib/agent-runtimes')
    const runtime = detectRuntime('opencode')
    expect(runtime).toMatchObject({
      id: 'opencode',
      installed: true,
      version: '1.4.3',
      running: true,
      authenticated: true,
    })
  })
})
