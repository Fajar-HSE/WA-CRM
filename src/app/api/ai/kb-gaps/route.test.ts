import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  rows: [] as unknown[],
  denied: false,
  updates: [] as Record<string, unknown>[],
  deletes: 0,
  found: true,
  filters: [] as string[],
}))

vi.mock('next/server', () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({ body, status: init?.status ?? 200 }),
  },
}))

function db() {
  const chain: Record<string, unknown> = {}
  chain.select = () => chain
  chain.eq = (c: string, v: unknown) => {
    h.filters.push(`${c}=${String(v)}`)
    return chain
  }
  chain.is = () => chain
  chain.not = () => chain
  chain.order = () => chain
  chain.limit = async () => ({ data: h.rows, error: null })
  chain.maybeSingle = async () => ({ data: h.found ? { id: 'x' } : null, error: null })
  chain.update = (patch: Record<string, unknown>) => {
    h.updates.push(patch)
    return chain
  }
  chain.delete = () => {
    h.deletes += 1
    return chain
  }
  // delete().eq().eq() is awaited directly
  ;(chain as { then?: unknown }).then = undefined
  return { from: () => chain }
}

vi.mock('@/lib/auth/account', () => ({
  requireRole: async () => {
    if (h.denied) throw new Error('forbidden')
    return { supabase: db(), accountId: 'acc-1', userId: 'user-1' }
  },
  toErrorResponse: () => ({ body: { error: 'denied' }, status: 403 }),
}))

import { GET } from './route'
import { PATCH } from './[id]/route'

const ID = '00000000-0000-4000-8000-000000000001'
const params = (id = ID) => ({ params: Promise.resolve({ id }) })
type Res = { status: number; body: Record<string, unknown> }

beforeEach(() => {
  h.rows = []
  h.denied = false
  h.updates = []
  h.deletes = 0
  h.found = true
  h.filters = []
})

describe('GET /api/ai/kb-gaps', () => {
  it("returns the account's open gaps", async () => {
    h.rows = [{ id: 'a', question: 'SKKNI TOT?' }]
    const res = (await GET(new Request('http://t/api/ai/kb-gaps'))) as unknown as Res
    expect(res.status).toBe(200)
    expect(res.body.gaps).toHaveLength(1)
    expect(h.filters).toContain('account_id=acc-1')
  })

  it('is refused for non-admins', async () => {
    h.denied = true
    expect(((await GET(new Request('http://t'))) as unknown as Res).status).toBe(403)
  })
})

describe('PATCH /api/ai/kb-gaps/:id', () => {
  const patch = (body: unknown, id = ID) =>
    PATCH(new Request('http://t', { method: 'PATCH', body: JSON.stringify(body) }), params(id)) as unknown as Promise<Res>

  it('marks resolved and reopens', async () => {
    expect((await patch({ resolved: true })).status).toBe(200)
    expect(h.updates[0]).toMatchObject({ resolved_by: 'user-1' })
    await patch({ resolved: false })
    expect(h.updates[1]).toEqual({ resolved_at: null, resolved_by: null })
  })

  it('rejects a bad id, a bad body and an unknown row', async () => {
    expect((await patch({ resolved: true }, 'nope')).status).toBe(404)
    expect((await patch({ resolved: 'yes' })).status).toBe(400)
    h.found = false
    expect((await patch({ resolved: true })).status).toBe(404)
  })
})
