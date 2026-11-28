import { test, expect } from '@playwright/test'
import { API_KEY_HEADER } from './helpers'

test.describe('Hosted observation continuation guard', () => {
  test('requires auth', async ({ request }) => {
    const res = await request.post('/api/sessions/continue', {
      data: {
        kind: 'claude-code',
        id: 'abc123',
        prompt: 'ping',
      },
    })
    expect(res.status()).toBe(401)
  })

  test('refuses unsupported provider continuation before parsing kind', async ({ request }) => {
    const res = await request.post('/api/sessions/continue', {
      headers: API_KEY_HEADER,
      data: {
        kind: 'gateway',
        id: 'abc123',
        prompt: 'ping',
      },
    })
    expect(res.status()).toBe(409)
  })

  test('refuses continuation before parsing a session path', async ({ request }) => {
    const res = await request.post('/api/sessions/continue', {
      headers: API_KEY_HEADER,
      data: {
        kind: 'codex-cli',
        id: 'abc/../bad',
        prompt: 'ping',
      },
    })
    expect(res.status()).toBe(409)
  })

  test('refuses continuation even with an empty prompt', async ({ request }) => {
    const res = await request.post('/api/sessions/continue', {
      headers: API_KEY_HEADER,
      data: {
        kind: 'claude-code',
        id: 'abc123',
        prompt: '   ',
      },
    })
    expect(res.status()).toBe(409)
  })

  test('refuses continuation even with an oversized prompt', async ({ request }) => {
    const res = await request.post('/api/sessions/continue', {
      headers: API_KEY_HEADER,
      data: {
        kind: 'codex-cli',
        id: 'abc123',
        prompt: 'x'.repeat(6001),
      },
    })
    expect(res.status()).toBe(409)
  })
})
