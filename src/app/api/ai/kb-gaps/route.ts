import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'
import { getT } from '@/lib/i18n/translate'

const t = getT('Api')

/** GET /api/ai/kb-gaps?status=open|resolved (admin+): questions the KB could not answer. */
export async function GET(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin')
    const status = new URL(request.url).searchParams.get('status') === 'resolved' ? 'resolved' : 'open'
    let query = supabase
      .from('ai_kb_gaps')
      .select('id, question, excerpt_count, occurrences, first_seen_at, last_seen_at, resolved_at')
      .eq('account_id', accountId)
    query = status === 'open' ? query.is('resolved_at', null) : query.not('resolved_at', 'is', null)
    const { data, error } = await query.order('occurrences', { ascending: false }).order('last_seen_at', { ascending: false }).limit(50)
    if (error) {
      console.error('[ai/kb-gaps GET] error:', error)
      return NextResponse.json({ error: t('ai.kbGaps.loadFailed') }, { status: 500 })
    }
    return NextResponse.json({ gaps: data ?? [] })
  } catch (err) {
    return toErrorResponse(err)
  }
}
