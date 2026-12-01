import { AiError } from './types'
import { aiRequestTimeoutMs } from './defaults'
import { AI_USER_AGENT, providerHttpError, toNetworkError } from './providers/shared'
import { allowedPrivateHosts, validateHttpBaseUrl } from './providers/openai-compatible'
import { isDeliverableUrl } from '@/lib/webhooks/ssrf'
import { getT } from '@/lib/i18n/translate'

const t = getT('LibErrors')

// ============================================================
// Embeddings (any OpenAI-compatible provider).
//
// Used for the knowledge base's optional semantic-search path: embed
// each chunk at ingest, and embed the query at retrieval. Anthropic has
// no embeddings endpoint, so this is a separate, optional provider: OpenAI
// by default, or any service that speaks the OpenAI `/embeddings` format
// (Google Gemini's compatibility endpoint, Jina, a self-hosted server...).
// The account supplies a (possibly separate) key, and optionally a base
// URL, a model and a vector size.
//
// The column type is an unconstrained pgvector `vector` (migration 067),
// so any size works. Vectors of different models cannot be compared:
// changing the model means Reindex (the database skips vectors whose size
// differs from the question's, so nothing errors in the meantime).
// ============================================================

const OPENAI_EMBEDDINGS_URL = 'https://api.openai.com/v1/embeddings'

export const DEFAULT_EMBEDDING_MODEL = 'text-embedding-3-small'

/** Where the endpoint of an account's embeddings provider is read from. */
export interface EmbeddingsSettings {
  apiKey: string
  /** OpenAI-compatible base URL (e.g. https://host/v1). Null = OpenAI. */
  baseUrl: string | null
  /** Model id. Null = text-embedding-3-small (OpenAI only). */
  model: string | null
  /** Vector size to request (`dimensions`). Null = the model's own size. */
  dimensions: number | null
}

/** What a vector is for: a stored document passage, or a search query. */
export type EmbeddingTask = 'query' | 'passage'

/**
 * Jina's v3 models make better vectors when told whether the text is a
 * search query or a stored passage (an asymmetric retrieval model). Other
 * providers ignore or reject unknown fields, so this is sent to Jina only.
 */
export function jinaTaskFor(
  endpoint: string,
  model: string,
  task: EmbeddingTask | undefined,
): string | null {
  if (!task) return null
  let host = ''
  try {
    host = new URL(endpoint).hostname
  } catch {
    return null
  }
  if (host !== 'api.jina.ai' || !/^jina-embeddings-v3/i.test(model)) return null
  return task === 'query' ? 'retrieval.query' : 'retrieval.passage'
}

const RETRYABLE_STATUS = new Set([429, 503])
const MAX_RETRIES = 3
const MAX_RETRY_WAIT_MS = 10_000

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Wait before retry: the provider's Retry-After (seconds) if it sent one,
 *  otherwise 1s, 2s, 4s. Never longer than MAX_RETRY_WAIT_MS. */
export function retryDelayMs(res: Response, attempt: number): number {
  const header = Number(res.headers?.get?.('retry-after'))
  const wanted = Number.isFinite(header) && header > 0 ? header * 1000 : 1000 * 2 ** attempt
  return Math.min(wanted, MAX_RETRY_WAIT_MS)
}

// OpenAI accepts an array input; keep batches modest so a big re-index
// stays under request-size limits and partial failures are cheap.
const BATCH_SIZE = 96

interface EmbeddingResponse {
  data?: { embedding?: number[]; index?: number }[]
}

/**
 * The `/embeddings` URL for these settings. A blank base URL means OpenAI.
 * Anything else goes through the same checks as a custom chat provider
 * (https only, no credentials in the URL, private hosts only when
 * allow-listed), and a trailing `/embeddings` is accepted.
 */
export function embeddingsEndpoint(baseUrl: string | null | undefined): string {
  const value = (baseUrl ?? '').trim()
  if (!value) return OPENAI_EMBEDDINGS_URL
  const base = validateHttpBaseUrl(value).replace(/\/embeddings$/, '')
  return `${base}/embeddings`
}

/** Format a vector for a pgvector column / RPC param: `[0.1,0.2,...]`.
 *  PostgREST casts this text literal to `vector`; a raw JS array does
 *  not cast reliably. */
export function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(',')}]`
}

/**
 * Embed a list of strings, preserving input order. Batched; throws
 * `AiError` on provider/network failure so callers can decide whether
 * to degrade (retrieval) or surface (ingest).
 */
export async function embedTexts(
  settings: EmbeddingsSettings,
  inputs: string[],
  opts: { task?: EmbeddingTask; maxRetries?: number; timeoutMs?: number } = {},
): Promise<number[][]> {
  if (inputs.length === 0) return []
  const timeoutMs = opts.timeoutMs ?? aiRequestTimeoutMs()
  const maxRetries = opts.maxRetries ?? MAX_RETRIES

  const custom = !!(settings.baseUrl ?? '').trim()
  const model = (settings.model ?? '').trim() || (custom ? '' : DEFAULT_EMBEDDING_MODEL)
  if (!model) {
    throw new AiError(t('ai.embeddingsModelRequired'), {
      code: 'embeddings_model_required',
      status: 400,
    })
  }

  const endpoint = embeddingsEndpoint(settings.baseUrl)
  if (custom) {
    let deliverable = false
    try {
      deliverable = await isDeliverableUrl(endpoint, {
        allowPrivateHosts: allowedPrivateHosts(),
      })
    } catch {
      deliverable = false
    }
    if (!deliverable) {
      throw new AiError(t('ai.compatBlockedUrl', { envVar: 'AI_PROVIDER_ALLOWED_PRIVATE_HOSTS' }), {
        code: 'blocked_url',
        status: 400,
      })
    }
  }

  const out: number[][] = []

  for (let start = 0; start < inputs.length; start += BATCH_SIZE) {
    const batch = inputs.slice(start, start + BATCH_SIZE)

    const body: Record<string, unknown> = { model, input: batch }
    if (settings.dimensions) body.dimensions = settings.dimensions
    const jinaTask = jinaTaskFor(endpoint, model, opts.task)
    if (jinaTask) body.task = jinaTask

    let res: Response
    for (let attempt = 0; ; attempt++) {
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          // A redirect could carry the key to another host.
          redirect: 'manual',
          headers: {
            Authorization: `Bearer ${settings.apiKey}`,
            'Content-Type': 'application/json',
            'User-Agent': AI_USER_AGENT,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        })
      } catch (err) {
        throw toNetworkError(err)
      }
      // A provider's "too fast" / "busy" answer is temporary: wait and retry
      // a few times instead of failing the whole batch.
      if (!RETRYABLE_STATUS.has(res.status) || attempt >= maxRetries) break
      await sleep(retryDelayMs(res, attempt))
    }

    if (!res.ok) {
      throw await providerHttpError('Embeddings provider', res)
    }

    const data = (await res.json().catch(() => null)) as EmbeddingResponse | null
    const rows = data?.data
    if (!rows || rows.length !== batch.length) {
      throw new AiError(t('ai.embeddingsMalformed'), {
        code: 'embeddings_malformed',
      })
    }

    // Sort by index so order matches the input batch regardless of how
    // the provider returns them. A missing index reads as 0: Gemini's
    // OpenAI-compatible endpoint omits zero values, so its first vector has
    // none. The sorted indices must then be exactly 0..n-1; anything else
    // could misalign chunks with their vectors (chunk N gets chunk M's
    // embedding), so fail loud instead.
    const ordered = rows
      .map((r) => ({ ...r, index: r.index ?? 0 }))
      .sort((a, b) => a.index - b.index)
    if (ordered.some((r, position) => r.index !== position)) {
      throw new AiError(t('ai.embeddingsMissingIndices'), {
        code: 'embeddings_malformed',
      })
    }
    for (const r of ordered) {
      if (!Array.isArray(r.embedding) || r.embedding.length === 0) {
        throw new AiError(t('ai.embeddingsMissingVector'), {
          code: 'embeddings_malformed',
        })
      }
      // A non-finite number (NaN/Infinity) would otherwise reach Postgres
      // and fail insertion/RPC (or silently degrade to lexical search).
      // Reject it here as a malformed embedding so callers can fall back
      // cleanly. Vector length is intentionally NOT checked here: the
      // column is an unconstrained pgvector `vector` (migration 067) and
      // callers compare only same-sized vectors.
      if (r.embedding.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
        throw new AiError(t('ai.embeddingsMalformed'), {
          code: 'embeddings_malformed',
        })
      }
      out.push(r.embedding)
    }
  }

  // Every vector must have the same size, and the size the admin asked for
  // when they asked for one: a provider that ignores `dimensions` would
  // otherwise store vectors that cannot be compared with each other later.
  const size = out[0].length
  if (out.some((v) => v.length !== size)) {
    throw new AiError(t('ai.embeddingsInconsistent'), { code: 'embeddings_malformed' })
  }
  if (settings.dimensions && size !== settings.dimensions) {
    throw new AiError(t('ai.embeddingsDimMismatch', { expected: settings.dimensions, got: size }), {
      code: 'embeddings_dimension_mismatch',
      status: 400,
    })
  }

  return out
}
