import { describe, it, expect } from 'vitest'
import { chunkText, contextualizeChunk } from './chunk'

describe('chunkText', () => {
  it('returns nothing for empty / whitespace input', () => {
    expect(chunkText('')).toEqual([])
    expect(chunkText('   \n\n  ')).toEqual([])
  })

  it('keeps a short document as a single chunk', () => {
    expect(chunkText('Hello world')).toEqual(['Hello world'])
  })

  it('packs multiple paragraphs up to the char budget', () => {
    const a = 'A'.repeat(400)
    const b = 'B'.repeat(400)
    const c = 'C'.repeat(400)
    // 400 + 2 + 400 = 802 <= 900, but adding c would exceed → new chunk.
    const out = chunkText(`${a}\n\n${b}\n\n${c}`, { maxChars: 900 })
    expect(out).toHaveLength(2)
    expect(out[0]).toBe(`${a}\n\n${b}`)
    expect(out[1]).toBe(c)
  })

  it('hard-splits a paragraph larger than the budget', () => {
    const big = 'x'.repeat(2500)
    const out = chunkText(big, { maxChars: 1000 })
    expect(out).toHaveLength(3)
    expect(out.every((c) => c.length <= 1000)).toBe(true)
    expect(out.join('')).toBe(big)
  })

  it('collapses extra blank lines without emitting an empty chunk', () => {
    // Two short paragraphs pack into one chunk; the extra blank lines
    // must not produce an empty paragraph/chunk.
    const out = chunkText('one\n\n\n\ntwo')
    expect(out).toEqual(['one\n\ntwo'])
  })
})

describe('oversized paragraph made of lines', () => {
  it('packs whole lines and never cuts a line in the middle', () => {
    const lines = Array.from({ length: 40 }, (_, i) => `- Unit kompetensi nomor ${i + 1} ${'x'.repeat(40)}`)
    const out = chunkText(lines.join('\n'), { maxChars: 500 })
    expect(out.length).toBeGreaterThan(1)
    expect(out.every((c) => c.length <= 500)).toBe(true)
    expect(out.join('\n').split('\n')).toEqual(lines)
  })
})

describe('contextualizeChunk', () => {
  it('puts the title in front of the chunk', () => {
    expect(contextualizeChunk('Skema Analis SIG', 'Biaya Rp 1')).toBe('Skema Analis SIG\n\nBiaya Rp 1')
  })
  it('does nothing without a title or when the chunk already starts with it', () => {
    expect(contextualizeChunk(null, 'a')).toBe('a')
    expect(contextualizeChunk('  ', 'a')).toBe('a')
    expect(contextualizeChunk('Judul', 'judul lengkap')).toBe('judul lengkap')
  })
  it('cuts a very long title', () => {
    expect(contextualizeChunk('x'.repeat(500), 'a').split('\n')[0].length).toBe(200)
  })
})
