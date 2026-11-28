import { test, expect } from '@playwright/test'
import { API_KEY_HEADER } from './helpers'
test.describe('Session Controls API', () => {
  // ── GET /api/sessions ─────────────────────────

  test('GET /api/sessions returns sessions', async ({ request }) => {
    const res = await request.get('/api/sessions', { headers: API_KEY_HEADER })
    expect(res.status()).toBe(200)
    const body = await res.json()
    expect(body).toHaveProperty('sessions')
    expect(Array.isArray(body.sessions)).toBe(true)
  })

  test('GET /api/sessions includes native OpenCode local sessions when present', async ({ request }) => {
    const res = await request.get('/api/sessions', { headers: API_KEY_HEADER })
    expect(res.status()).toBe(200)
    const body = await res.json()
    const opencodeSession = body.sessions.find((session: any) => session.kind === 'opencode')

    expect(opencodeSession).toBeDefined()
    expect(opencodeSession.source).toBe('local')
    expect(typeof opencodeSession.id).toBe('string')
  })

  test('GET /api/sessions/transcript returns OpenCode transcript snippets', async ({ request }) => {
    const sessionsRes = await request.get('/api/sessions', { headers: API_KEY_HEADER })
    expect(sessionsRes.status()).toBe(200)
    const sessionsBody = await sessionsRes.json()
    const opencodeSession = sessionsBody.sessions.find((session: any) => session.kind === 'opencode')
    expect(opencodeSession).toBeDefined()

    const transcriptRes = await request.get(
      `/api/sessions/transcript?kind=opencode&id=${encodeURIComponent(opencodeSession.id)}&limit=5`,
      { headers: API_KEY_HEADER }
    )
    expect(transcriptRes.status()).toBe(200)
    const transcriptBody = await transcriptRes.json()
    expect(Array.isArray(transcriptBody.messages)).toBe(true)
    expect(transcriptBody.messages.length).toBeGreaterThan(0)
  })

  test('refuses continuation of an existing saved session', async ({ request }) => {
    const sessions = await request.get('/api/sessions', { headers: API_KEY_HEADER })
    const { sessions: rows } = await sessions.json()
    const saved = rows.find((row: { kind: string }) => row.kind === 'opencode')
    expect(saved).toBeDefined()
    const response = await request.post('/api/sessions/continue', {
      headers: API_KEY_HEADER,
      data: { kind: saved.kind, id: saved.id, prompt: 'Synthetic request; must not execute' },
    })
    expect(response.status()).toBe(409)
    expect((await response.json()).error).toContain('remote session control is not connected')
  })

  for (const action of ['set-thinking', 'set-verbose', 'set-label', 'do-magic']) {
    test(`refuses ${action} in observation mode, including valid-looking input`, async ({ request }) => {
      const response = await request.post(`/api/sessions?action=${action}`, {
        headers: API_KEY_HEADER,
        data: { sessionKey: 'synthetic-session', level: 'high', label: 'Synthetic label' },
      })
      expect(response.status()).toBe(409)
      expect((await response.json()).error).toContain('remote session control is not connected')
    })
  }

  test('refuses deletion of saved sessions', async ({ request }) => {
    const response = await request.delete('/api/sessions', {
      headers: API_KEY_HEADER, data: { sessionKey: 'synthetic-session' },
    })
    expect(response.status()).toBe(409)
    expect((await response.json()).error).toContain('remote session control is not connected')
  })

  test('refuses runtime termination of a saved session', async ({ request }) => {
    const response = await request.post('/api/sessions/synthetic-session/control', {
      headers: API_KEY_HEADER, data: { kind: 'codex-cli', action: 'terminate' },
    })
    expect(response.status()).toBe(409)
    expect((await response.json()).error).toContain('remote session control is not connected')
  })

  // ── Auth guard ────────────────────────────────

  test('GET /api/sessions without auth is rejected', async ({ request }) => {
    const res = await request.get('/api/sessions')
    expect([401, 403]).toContain(res.status())
  })

  test('POST /api/sessions without auth is rejected', async ({ request }) => {
    const res = await request.post('/api/sessions?action=set-thinking', {
      data: { sessionKey: 'test', level: 'high' },
    })
    expect([401, 403]).toContain(res.status())
  })

  test('DELETE /api/sessions without auth is rejected', async ({ request }) => {
    const res = await request.delete('/api/sessions', {
      data: { sessionKey: 'test' },
    })
    expect([401, 403]).toContain(res.status())
  })
})
