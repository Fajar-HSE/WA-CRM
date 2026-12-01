import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'
import { getT } from '@/lib/i18n/translate'

const t = getT('Api')
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
type Params = { params: Promise<{ id: string }> }

/** PATCH /api/ai/kb-gaps/:id  { resolved: boolean }  (admin+) */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { supabase, accountId, userId } = await requireRole('admin')
    const { id } = await params
    if (!UUID.test(id)) return NextResponse.json({ error: t('common.notFound') }, { status: 404 })
    const body = (await request.json().catch(() => null)) as { resolved?: unknown } | null
    if (!body || typeof body.resolved !== 'boolean') {
      return NextResponse.json({ error: t('ai.kbGaps.invalid') }, { status: 400 })
    }
    const { data, error } = await supabase
      .from('ai_kb_gaps')
      .update(
        body.resolved
          ? { resolved_at: new Date().toISOString(), resolved_by: userId }
          : { resolved_at: null, resolved_by: null },
      )
      .eq('account_id', accountId)
      .eq('id', id)
      .select('id')
      .maybeSingle()
    if (error) {
      console.error('[ai/kb-gaps PATCH] error:', error)
      return NextResponse.json({ error: t('ai.kbGaps.actionFailed') }, { status: 500 })
    }
    if (!data) return NextResponse.json({ error: t('common.notFound') }, { status: 404 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    return toErrorResponse(err)
  }
}

/** DELETE /api/ai/kb-gaps/:id  (admin+) */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { supabase, accountId } = await requireRole('admin')
    const { id } = await params
    if (!UUID.test(id)) return NextResponse.json({ error: t('common.notFound') }, { status: 404 })
    const { error } = await supabase.from('ai_kb_gaps').delete().eq('account_id', accountId).eq('id', id)
    if (error) {
      console.error('[ai/kb-gaps DELETE] error:', error)
      return NextResponse.json({ error: t('ai.kbGaps.actionFailed') }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    return toErrorResponse(err)
  }
}
