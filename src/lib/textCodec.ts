/** Real text codecs used by the Cipher tool and Terminal encode/decode. */

export type CipherId =
  | 'caesar'
  | 'rot13'
  | 'vigenere'
  | 'atbash'
  | 'base64'
  | 'binary'
  | 'hex'

export const CIPHERS: { id: CipherId; name: string; needsShift?: boolean; needsKey?: boolean }[] = [
  { id: 'caesar', name: 'CAESAR', needsShift: true },
  { id: 'rot13', name: 'ROT13' },
  { id: 'vigenere', name: 'VIGENERE', needsKey: true },
  { id: 'atbash', name: 'ATBASH' },
  { id: 'base64', name: 'BASE64' },
  { id: 'binary', name: 'BINARY' },
  { id: 'hex', name: 'HEX' },
]

function shiftChar(ch: string, shift: number): string {
  const code = ch.charCodeAt(0)
  if (code >= 65 && code <= 90) return String.fromCharCode(((code - 65 + shift + 26 * 10) % 26) + 65)
  if (code >= 97 && code <= 122) return String.fromCharCode(((code - 97 + shift + 26 * 10) % 26) + 97)
  return ch
}

export function caesar(text: string, shift: number, decode = false): string {
  const s = (decode ? -shift : shift) | 0
  return [...text].map((ch) => shiftChar(ch, s)).join('')
}

export function rot13(text: string): string {
  return caesar(text, 13)
}

export function atbash(text: string): string {
  return [...text]
    .map((ch) => {
      const code = ch.charCodeAt(0)
      if (code >= 65 && code <= 90) return String.fromCharCode(90 - (code - 65))
      if (code >= 97 && code <= 122) return String.fromCharCode(122 - (code - 97))
      return ch
    })
    .join('')
}

function lettersOnly(key: string): string {
  return key.replace(/[^A-Za-z]/g, '')
}

export function vigenere(text: string, key: string, decode = false): string {
  const k = lettersOnly(key)
  if (!k) return text
  let i = 0
  return [...text]
    .map((ch) => {
      const code = ch.charCodeAt(0)
      const isUpper = code >= 65 && code <= 90
      const isLower = code >= 97 && code <= 122
      if (!isUpper && !isLower) return ch
      const base = isUpper ? 65 : 97
      const shift = k[i % k.length]!.toUpperCase().charCodeAt(0) - 65
      i += 1
      const dir = decode ? -shift : shift
      return String.fromCharCode(((code - base + dir + 26 * 10) % 26) + base)
    })
    .join('')
}

export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

export function fromBase64(text: string): string {
  const trimmed = text.replace(/\s+/g, '')
  const bin = atob(trimmed)
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function toBinary(text: string): string {
  const bytes = new TextEncoder().encode(text)
  return [...bytes].map((b) => b.toString(2).padStart(8, '0')).join(' ')
}

export function fromBinary(text: string): string {
  const bits = text.trim().split(/\s+/).filter(Boolean)
  const bytes = new Uint8Array(bits.map((b) => parseInt(b, 2) & 0xff))
  return new TextDecoder().decode(bytes)
}

export function toHex(text: string): string {
  const bytes = new TextEncoder().encode(text)
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function fromHex(text: string): string {
  const hex = text.replace(/\s+/g, '')
  if (hex.length % 2 !== 0) throw new Error('hex length must be even')
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return new TextDecoder().decode(bytes)
}

export function applyCipher(
  id: CipherId,
  text: string,
  mode: 'encode' | 'decode',
  opts: { shift?: number; key?: string } = {},
): string {
  const decode = mode === 'decode'
  switch (id) {
    case 'caesar':
      return caesar(text, opts.shift ?? 3, decode)
    case 'rot13':
      return rot13(text)
    case 'vigenere':
      return vigenere(text, opts.key ?? '', decode)
    case 'atbash':
      return atbash(text)
    case 'base64':
      return decode ? fromBase64(text) : toBase64(text)
    case 'binary':
      return decode ? fromBinary(text) : toBinary(text)
    case 'hex':
      return decode ? fromHex(text) : toHex(text)
  }
}
