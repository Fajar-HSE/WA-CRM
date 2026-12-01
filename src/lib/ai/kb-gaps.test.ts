import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('./admin-client', () => ({ supabaseAdmin: () => ({ rpc: h.rpc }) }))

import { cleanQuestion, questionFingerprint, recordKbGap } from './kb-gaps'

beforeEach(() => {
  h.rpc.mockReset()
  h.rpc.mockResolvedValue({ error: null })
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://db.test')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('cleanQuestion', () => {
  it('masks phone numbers, e-mail and keys and keeps the question', () => {
    const out = cleanQuestion('Halo 6281234567890, email ani@x.com, key sk-live-abcdefghijklmnop. SKKNI TOT berapa?')
    expect(out).toContain('SKKNI TOT berapa?')
    expect(out).not.toContain('6281234567890')
    expect(out).not.toContain('ani@x.com')
    expect(out).not.toContain('abcdefghijklmnop')
  })

  it('collapses whitespace and cuts to 200 characters', () => {
    expect(cleanQuestion('a   b\n c')).toBe('a b c')
    expect(cleanQuestion('x'.repeat(500)).length).toBeLessThanOrEqual(201)
  })
})

describe('questionFingerprint', () => {
  it('ignores case, punctuation and spacing', () => {
    expect(questionFingerprint('SKKNI untuk TOT, nomor berapa?')).toBe(
      questionFingerprint('skkni untuk tot nomor   berapa'),
    )
    expect(questionFingerprint('a b')).not.toBe(questionFingerprint('a c'))
  })
})

describe('recordKbGap', () => {
  it('writes the cleaned question through record_kb_gap', async () => {
    await recordKbGap('acc-1', 'SKKNI TOT berapa? 6281234567890', 3)
    expect(h.rpc).toHaveBeenCalledTimes(1)
    const [fn, args] = h.rpc.mock.calls[0]
    expect(fn).toBe('record_kb_gap')
    expect(args).toMatchObject({ p_account_id: 'acc-1', p_excerpt_count: 3 })
    expect(args.p_question).not.toContain('6281234567890')
    expect(args.p_fingerprint).toMatch(/^[0-9a-f]{32}$/)
  })

  it('skips empty questions and a missing service key, and never throws', async () => {
    await recordKbGap('acc-1', '  ', 0)
    expect(h.rpc).not.toHaveBeenCalled()
    h.rpc.mockRejectedValueOnce(new Error('down'))
    await expect(recordKbGap('acc-1', 'pertanyaan valid', 0)).resolves.toBeUndefined()
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
    h.rpc.mockClear()
    await recordKbGap('acc-1', 'pertanyaan valid', 0)
    expect(h.rpc).not.toHaveBeenCalled()
  })
})
