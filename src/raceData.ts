import { createClient, type RealtimeChannel } from '@supabase/supabase-js'
import { decryptGender, encryptGender } from './revealCrypto'

export type GenderPrediction = 'Boy' | 'Girl'

export interface RaceEntry {
  id: string
  name: string
  prediction: GenderPrediction
  babyName: string
  createdAt: string
}

export interface RaceSettings {
  gender: GenderPrediction
  revealed: boolean
  organizerCode?: string
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null

const localKey = 'gender-reveal-entries'
const deviceKey = 'gender-reveal-device-id'

export function getGuestDeviceId() {
  let deviceId = localStorage.getItem(deviceKey)
  if (!deviceId) {
    deviceId = crypto.randomUUID()
    localStorage.setItem(deviceKey, deviceId)
  }
  return deviceId
}

export function hasSubmittedLocally() {
  return localStorage.getItem('gender-reveal-submitted') === 'true'
}

export function readLocalEntries(): RaceEntry[] {
  try {
    return JSON.parse(localStorage.getItem(localKey) || '[]') as RaceEntry[]
  } catch {
    return []
  }
}

export function saveLocalEntry(entry: RaceEntry) {
  const entries = readLocalEntries()
  localStorage.setItem(localKey, JSON.stringify([...entries, entry]))
}

export async function fetchEntries(eventId: string): Promise<RaceEntry[]> {
  if (!supabase) return readLocalEntries()

  const { data, error } = await supabase
    .from('race_entries')
    .select('*')
    .eq('event_id', eventId)
    .order('created_at', { ascending: true })

  if (error) throw error

  return (data || []).map((row) => ({
    id: row.id,
    name: row.guest_name,
    prediction: row.prediction,
    babyName: row.baby_name,
    createdAt: row.created_at,
  }))
}

export async function fetchGuestEntryByDevice(eventId: string): Promise<RaceEntry | null> {
  const deviceId = getGuestDeviceId()
  if (!supabase) {
    return readLocalEntries().find((entry) => entry.id === deviceId) ?? null
  }

  const { data, error } = await supabase
    .from('race_entries')
    .select('*')
    .eq('event_id', eventId)
    .eq('device_id', deviceId)
    .maybeSingle()

  if (error || !data) return null

  return {
    id: data.id,
    name: data.guest_name,
    prediction: data.prediction,
    babyName: data.baby_name,
    createdAt: data.created_at,
  }
}

export async function addEntry(eventId: string, entry: Omit<RaceEntry, 'id' | 'createdAt'>) {
  const deviceId = getGuestDeviceId()

  if (!supabase) {
    if (hasSubmittedLocally()) throw new Error('This device has already submitted an entry')

    const localEntry: RaceEntry = {
      ...entry,
      id: deviceId,
      createdAt: new Date().toISOString(),
    }
    saveLocalEntry(localEntry)
    localStorage.setItem('gender-reveal-submitted', 'true')
    return localEntry
  }

  const { data: existing } = await supabase
    .from('race_entries')
    .select('id')
    .eq('event_id', eventId)
    .eq('device_id', deviceId)
    .maybeSingle()

  if (existing) throw new Error('This device has already submitted an entry')

  const { data, error } = await supabase
    .from('race_entries')
    .insert({
      event_id: eventId,
      device_id: deviceId,
      guest_name: entry.name,
      prediction: entry.prediction,
      baby_name: entry.babyName,
    })
    .select()
    .single()

  if (error) throw error

  return {
    id: data.id,
    name: data.guest_name,
    prediction: data.prediction,
    babyName: data.baby_name,
    createdAt: data.created_at,
  } as RaceEntry
}

export function subscribeToEntries(eventId: string, callback: () => void): RealtimeChannel | null {
  if (!supabase) {
    const handler = (event: StorageEvent) => {
      if (event.key === localKey) callback()
    }
    window.addEventListener('storage', handler)
    return null
  }

  return supabase
    .channel(`race-${eventId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'race_entries', filter: `event_id=eq.${eventId}` },
      callback,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'race_settings', filter: `event_id=eq.${eventId}` },
      callback,
    )
    .subscribe()
}

export async function fetchSettings(eventId: string): Promise<RaceSettings | null> {
  if (!supabase) {
    const storedGender = localStorage.getItem('gender-reveal-gender')
    const gender = storedGender ? await decryptGender(storedGender) : 'Boy'
    return {
      gender,
      revealed: localStorage.getItem('gender-reveal-revealed') === 'true',
      organizerCode: localStorage.getItem('gender-reveal-organizer-code') || undefined,
    }
  }

  const { data, error } = await supabase
    .from('race_settings')
    .select('encrypted_gender, revealed, organizer_code')
    .eq('event_id', eventId)
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  return {
    gender: await decryptGender(data.encrypted_gender),
    revealed: data.revealed,
    organizerCode: data.organizer_code ?? undefined,
  }
}

export async function saveSettings(eventId: string, settings: RaceSettings) {
  const encryptedGender = await encryptGender(settings.gender)

  if (!supabase) {
    localStorage.setItem('gender-reveal-gender', encryptedGender)
    localStorage.setItem('gender-reveal-revealed', String(settings.revealed))
    if (settings.organizerCode) {
      localStorage.setItem('gender-reveal-organizer-code', settings.organizerCode)
    }
    return
  }

  const { error } = await supabase
    .from('race_settings')
    .upsert(
      {
        event_id: eventId,
        encrypted_gender: encryptedGender,
        revealed: settings.revealed,
        organizer_code: settings.organizerCode ?? null,
      },
      { onConflict: 'event_id' },
    )

  if (error) throw error
}
