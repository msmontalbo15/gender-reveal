const encoder = new TextEncoder()
const decoder = new TextDecoder()

function getPassphrase() {
  return String(import.meta.env.VITE_REVEAL_PASSPHRASE || 'change-this-reveal-passphrase')
}

async function deriveKey(passphrase: string) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: encoder.encode('gender-reveal-event-v1'), iterations: 210000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptGender(gender: 'Boy' | 'Girl') {
  const key = await deriveKey(getPassphrase())
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(gender))

  const payload = new Uint8Array(iv.length + encrypted.byteLength)
  payload.set(iv)
  payload.set(new Uint8Array(encrypted), iv.length)
  return `encrypted:v1:${btoa(String.fromCharCode(...payload))}`
}

export async function decryptGender(value: string): Promise<'Boy' | 'Girl'> {
  if (value === 'Boy' || value === 'Girl') return value
  if (!value.startsWith('encrypted:v1:')) throw new Error('Invalid encrypted gender payload')

  const binary = atob(value.slice('encrypted:v1:'.length))
  const payload = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  const iv = payload.slice(0, 12)
  const ciphertext = payload.slice(12)
  const key = await deriveKey(getPassphrase())
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext)
  const gender = decoder.decode(decrypted)

  if (gender !== 'Boy' && gender !== 'Girl') throw new Error('Invalid decrypted gender')
  return gender
}
