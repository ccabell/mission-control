// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, truncateSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const state = vi.hoisted(() => ({ home: '', read: vi.fn() }))
vi.mock('fs', async importOriginal => {
  const actual = await importOriginal<typeof import('fs')>()
  state.read.mockImplementation(actual.readSync)
  return { ...actual, default: { ...actual, readSync: state.read }, readSync: state.read }
})
vi.mock('@/lib/config', () => ({ config: { get homeDir() { return state.home } } }))
import { scanCodexSessions } from '@/lib/codex-sessions'
afterEach(() => {
  vi.useRealTimers()
  // This test owns the exact directory returned by mkdtempSync.
  if (state.home) rmSync(state.home, { recursive: true, force: true })
})
describe('Codex transcript cache', () => {
  it('reads unchanged files once, expires activity, refreshes changes and removes deleted sessions', () => {
    state.home = mkdtempSync(join(tmpdir(), 'mc-codex-cache-'))
    const root = join(state.home, '.codex', 'sessions')
    mkdirSync(root, { recursive: true })
    const file = join(root, 'synthetic.jsonl')
    const entry = (id: string) => JSON.stringify({ type: 'session_meta', timestamp: new Date().toISOString(), payload: { id, cwd: state.home } })
    writeFileSync(file, entry('first'))
    state.read.mockClear()
    expect(scanCodexSessions()[0]).toMatchObject({ sessionId: 'first', isActive: true })
    expect(scanCodexSessions()[0].sessionId).toBe('first')
    expect(state.read).toHaveBeenCalledTimes(2)
    vi.useFakeTimers()
    vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000)
    expect(scanCodexSessions()[0].isActive).toBe(false)
    expect(state.read).toHaveBeenCalledTimes(2)
    writeFileSync(file, entry('changed-session'))
    expect(scanCodexSessions()[0].sessionId).toBe('changed-session')
    expect(state.read).toHaveBeenCalledTimes(4)
    rmSync(file)
    expect(scanCodexSessions()).toEqual([])
  })

  it('does not read a 510 MB transcript and still discovers smaller sessions', () => {
    state.home = mkdtempSync(join(tmpdir(), 'mc-codex-large-'))
    const root = join(state.home, '.codex', 'sessions')
    mkdirSync(root, { recursive: true })
    const oversized = join(root, 'oversized.jsonl')
    writeFileSync(oversized, '')
    truncateSync(oversized, 510 * 1024 * 1024)
    const normal = join(root, 'normal.jsonl')
    writeFileSync(normal, JSON.stringify({ type: 'session_meta', timestamp: new Date().toISOString(), payload: { id: 'normal', cwd: state.home } }))
    state.read.mockClear()
    expect(scanCodexSessions().map(session => session.sessionId)).toEqual(['normal'])
    expect(state.read).toHaveBeenCalledTimes(2)
    scanCodexSessions()
    expect(state.read).toHaveBeenCalledTimes(2)
    // A skipped file becomes discoverable if its size later returns to normal.
    writeFileSync(oversized, JSON.stringify({ type: 'session_meta', timestamp: new Date().toISOString(), payload: { id: 'recovered', cwd: state.home } }))
    expect(scanCodexSessions().map(session => session.sessionId)).toContain('recovered')
  })

  it('defers files over the aggregate read budget and discovers them on the next scan', () => {
    state.home = mkdtempSync(join(tmpdir(), 'mc-codex-budget-'))
    const root = join(state.home, '.codex', 'sessions')
    mkdirSync(root, { recursive: true })
    for (let index = 0; index < 3; index++) {
      const line = JSON.stringify({ type: 'session_meta', timestamp: new Date().toISOString(), payload: { id: `session-${index}`, cwd: state.home } })
      writeFileSync(join(root, `${index}.jsonl`), line.padEnd(12 * 1024 * 1024, ' '))
    }
    expect(scanCodexSessions()).toHaveLength(2)
    expect(scanCodexSessions()).toHaveLength(3)
  })
})
