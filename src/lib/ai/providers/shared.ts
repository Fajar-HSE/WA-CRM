import { AiError, type AiUsage, type ChatMessage } from '../types'
import { getT } from '@/lib/i18n/translate'
import { scrubText } from '@/lib/logging/sanitize'

const t = getT('LibErrors')

// ============================================================
// Bits shared by the OpenAI + Anthropic adapters.
// ============================================================

export interface ProviderArgs {
  apiKey: string
  model: string
  systemPrompt: string
  messages: ChatMessage[]
  timeoutMs: number
  /** Custom OpenAI-compatible base URL; omitted for native providers. */
  baseUrl?: string | null
}

/**
 * Coerce a provider's usage block into our normalized `AiUsage`, tolerant
 * of missing/partial fields (providers differ and older API versions may
 * omit counts). Returns null when there's nothing usable, so logging can
 * distinguish "no usage reported" from "zero tokens". `total` falls back
 * to prompt + completion when the provider doesn't send it (Anthropic).
 */
export function normalizeUsage(raw: {
  prompt?: unknown
  completion?: unknown
  total?: unknown
}): AiUsage | null {
  const num = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0
  const promptTokens = num(raw.prompt)
  const completionTokens = num(raw.completion)
  const total = num(raw.total)
  const totalTokens = total > 0 ? total : promptTokens + completionTokens
  if (promptTokens === 0 && completionTokens === 0 && totalTokens === 0) {
    return null
  }
  return { promptTokens, completionTokens, totalTokens }
}

/** Map a fetch rejection (timeout / DNS / offline) to a typed AiError. */
export function toNetworkError(err: unknown): AiError {
  if (err instanceof DOMException && err.name === 'TimeoutError') {
    return new AiError(t('ai.timeout'), {
      code: 'timeout',
      status: 504,
    })
  }
  const msg = err instanceof Error ? err.message : String(err)
  return new AiError(t('ai.unreachable', { message: msg }), {
    code: 'network_error',
    status: 502,
  })
}

/** Identifies this app to providers; some gateways refuse a bare client. */
export const AI_USER_AGENT = 'KompetenCRM/1.0 (+https://kompeten.my.id)'

const DETAIL_MAX = 200

/**
 * The reason a provider gave for an error. Providers differ: OpenAI-style
 * `{error:{message}}`, `{error:"..."}`, `{message}`, `{detail}`, or no JSON
 * at all (a gateway's HTML block page). For non-JSON bodies a short,
 * cleaned text snippet is returned so the admin can see e.g.
 * "Attention Required! | Cloudflare". Never throws.
 */
export async function errorDetail(res: Response): Promise<string> {
  let raw = ''
  try {
    raw =
      typeof res.text === 'function'
        ? await res.text()
        : JSON.stringify(await res.json())
  } catch {
    return ''
  }
  const trimmed = raw.trim()
  if (!trimmed) return ''

  try {
    const body = JSON.parse(trimmed) as Record<string, unknown>
    const err = body?.error
    const pick =
      typeof err === 'string'
        ? err
        : err && typeof err === 'object'
          ? ((err as { message?: unknown }).message ?? '')
          : (body?.message ?? body?.detail ?? '')
    return typeof pick === 'string' ? clean(pick) : ''
  } catch {
    // Not JSON: use a text snippet (HTML title/tags stripped).
    const title = /<title[^>]*>([^<]*)<\/title>/i.exec(trimmed)?.[1]
    return clean(title ?? trimmed.replace(/<[^>]*>/g, ' '))
  }
}

function clean(text: string): string {
  const flat = scrubText(text.replace(/\s+/g, ' ').trim())
  return flat.length > DETAIL_MAX ? `${flat.slice(0, DETAIL_MAX)}…` : flat
}

/** Build a typed AiError from a non-2xx provider response, pulling the
 *  provider's own error message out of the JSON body when present. */
export async function providerHttpError(
  provider: string,
  res: Response,
): Promise<AiError> {
  const detail = await errorDetail(res)

  const { status } = res
  const code =
    status === 401 || status === 403
      ? 'invalid_key'
      : status === 402
        ? 'payment_required'
        : status === 429
          ? 'rate_limited'
          : 'provider_error'
  const base =
    code === 'invalid_key'
      ? t('ai.invalidKey', { provider, status: String(status) })
      : code === 'payment_required'
        ? t('ai.paymentRequired', { provider })
        : code === 'rate_limited'
          ? t('ai.rateLimited', { provider })
          : t('ai.apiError', { provider, status: String(status) })

  return new AiError(detail ? `${base}: ${detail}` : base, {
    code,
    // Surface an auth failure as 401 so the settings "Test key" button
    // can show "invalid key"; everything else is an upstream 502.
    status: code === 'invalid_key' ? 401 : 502,
  })
}

/**
 * Collapse consecutive same-role turns into one (joined with blank
 * lines). Anthropic requires strictly alternating roles; merging is
 * also harmless for OpenAI and keeps the transcript compact.
 */
export function mergeConsecutive(messages: ChatMessage[]): ChatMessage[] {
  const out: ChatMessage[] = []
  for (const m of messages) {
    const last = out[out.length - 1]
    if (last && last.role === m.role) {
      last.content = `${last.content}\n\n${m.content}`
    } else {
      out.push({ role: m.role, content: m.content })
    }
  }
  return out
}
