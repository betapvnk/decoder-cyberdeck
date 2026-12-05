/** Key material from crypto.getRandomValues. */
import { SAMPLE_KEY_WORDS } from '../data/sample'

export type KeyFormat = 'hex' | 'base32' | 'passphrase'

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(Math.max(1, Math.min(128, length)))
  crypto.getRandomValues(bytes)
  return bytes
}

export function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function bytesToBase32(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

export function randomPassphrase(wordCount: number): string {
  const n = Math.max(3, Math.min(12, wordCount))
  const words = SAMPLE_KEY_WORDS
  const idx = new Uint32Array(n)
  crypto.getRandomValues(idx)
  return Array.from({ length: n }, (_, i) => words[idx[i]! % words.length]).join('-')
}

export function generateKey(format: KeyFormat, length: number): string {
  if (format === 'passphrase') return randomPassphrase(length)
  const bytes = randomBytes(length)
  return format === 'base32' ? bytesToBase32(bytes) : bytesToHex(bytes)
}
