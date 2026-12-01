// ============================================================
// Knowledge-base chunking.
//
// Splits a pasted document into retrieval-sized pieces. Paragraph-aware
// (FAQ/policy docs are naturally paragraph-delimited, and each Q&A stays
// intact), greedily packed up to `maxChars`, with oversized paragraphs
// hard-split as a fallback. Pure + deterministic so it's trivially
// testable and produces stable chunk boundaries across re-ingests.
// ============================================================

const DEFAULT_MAX_CHARS = 1200

export function chunkText(
  content: string,
  opts: { maxChars?: number } = {},
): string[] {
  const maxChars = opts.maxChars ?? DEFAULT_MAX_CHARS
  const text = content.replace(/\r\n/g, '\n').trim()
  if (!text) return []

  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)

  const chunks: string[] = []
  let current = ''

  const flush = () => {
    const trimmed = current.trim()
    if (trimmed) chunks.push(trimmed)
    current = ''
  }

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      // Paragraph alone exceeds the budget — flush what we have, then
      // pack its lines (a list of units, one per line, must not be cut
      // in the middle of an item), hard-splitting only a single line
      // that is itself too long.
      flush()
      let block = ''
      const flushBlock = () => {
        const trimmed = block.trim()
        if (trimmed) chunks.push(trimmed)
        block = ''
      }
      for (const line of para.split('\n')) {
        if (line.length > maxChars) {
          flushBlock()
          for (let i = 0; i < line.length; i += maxChars) {
            const slice = line.slice(i, i + maxChars).trim()
            if (slice) chunks.push(slice)
          }
          continue
        }
        if (block && block.length + 1 + line.length > maxChars) flushBlock()
        block = block ? `${block}\n${line}` : line
      }
      flushBlock()
      continue
    }
    // +2 accounts for the "\n\n" joiner we add between paragraphs.
    if (current && current.length + 2 + para.length > maxChars) flush()
    current = current ? `${current}\n\n${para}` : para
  }
  flush()

  return chunks
}

/** Longest document title put in front of a chunk. */
const TITLE_MAX_CHARS = 200

/**
 * A chunk read on its own often does not say what it is about ("Rp 3.500.000
 * per peserta", a list of units). Putting the document's title in front of
 * every chunk fixes that for both searches: the title words are embedded with
 * the text and are matched by keyword search, and the model sees which
 * document an excerpt comes from. Nothing is added when there is no title or
 * the chunk already starts with it.
 */
export function contextualizeChunk(title: string | null | undefined, chunk: string): string {
  const t = (title ?? '').replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX_CHARS)
  if (!t) return chunk
  if (chunk.trim().toLowerCase().startsWith(t.toLowerCase())) return chunk
  return `${t}\n\n${chunk}`
}
