import { describe, expect, it } from 'vitest'
import { providerHttpError } from './shared'

function res(status: number, body: unknown): Response {
  return {
    status,
    ok: false,
    json: async () => body,
  } as unknown as Response
}

describe('providerHttpError', () => {
  it.each([401, 403])('maps %i to invalid_key and names the HTTP status', async (status) => {
    const err = await providerHttpError('P', res(status, { error: { message: 'nope' } }))
    expect(err.code).toBe('invalid_key')
    expect(err.status).toBe(401)
    expect(err.message).toContain(`HTTP ${status}`)
    expect(err.message).toContain('nope')
  })

  it('maps 402 to payment_required with a balance message', async () => {
    const err = await providerHttpError('P', res(402, { error: 'Saldo habis' }))
    expect(err.code).toBe('payment_required')
    expect(err.message).toContain('402')
    expect(err.message).toContain('Saldo habis')
  })

  it('maps 429 to rate_limited and others to provider_error', async () => {
    expect((await providerHttpError('P', res(429, {}))).code).toBe('rate_limited')
    const other = await providerHttpError('P', res(404, { error: { message: 'model not found' } }))
    expect(other.code).toBe('provider_error')
    expect(other.message).toContain('404')
    expect(other.message).toContain('model not found')
  })

  it('still builds an error when the body is not JSON', async () => {
    const bad = {
      status: 403,
      ok: false,
      json: async () => {
        throw new Error('not json')
      },
    } as unknown as Response
    const err = await providerHttpError('P', bad)
    expect(err.code).toBe('invalid_key')
    expect(err.message).toContain('HTTP 403')
  })
})
