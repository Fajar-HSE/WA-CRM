import { createHash } from 'node:crypto'
import { supabaseAdmin } from './admin-client'
import { scrubText } from '@/lib/logging/sanitize'

// ============================================================
// Knowledge-base gaps: when the auto-reply bot hands a conversation to a
// human, the customer's last question is noted (migration 069) so an admin
// can see which topics the knowledge base still lacks.
//
// Privacy: only the one question, cut to 200 characters, with keys,
// tokens, e-mail addresses and long numbers (phone numbers) masked.
// Never throws, never blocks the hand-off.
// ============================================================

const MAX_QUESTION = 200
const WRITE_TIMEOUT_MS = 2500

/** The question as it is stored: cleaned and shortened. */
export function cleanQuestion(text: string): string {
  const flat = scrubText(text.replace(/\s+/g, ' ').trim())
  return flat.length > MAX_QUESTION ? `${flat.slice(0, MAX_QUESTION)}…` : flat
}

/** Same question, written a little differently, gives the same fingerprint. */
export function questionFingerprint(question: string): string {
  const words = question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  return createHash('sha256').update(words.join(' ')).digest('hex').slice(0, 32)
}

export async function recordKbGap(
  accountId: string,
  question: string,
  excerptCount: number,
): Promise<void> {
  try {
    const cleaned = cleanQuestion(question)
    if (cleaned.length < 3) return
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return

    const write = supabaseAdmin().rpc('record_kb_gap', {
      p_account_id: accountId,
      p_question: cleaned,
      p_fingerprint: questionFingerprint(cleaned),
      p_excerpt_count: Math.max(0, Math.floor(excerptCount)),
    })
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), WRITE_TIMEOUT_MS)
    })
    const result = await Promise.race([Promise.resolve(write), timeout])
    if (timer) clearTimeout(timer)
    if (result !== 'timeout' && result.error) {
      console.error('[ai kb-gaps] could not record:', result.error.message)
    }
  } catch (err) {
    console.error('[ai kb-gaps] could not record:', err)
  }
}
