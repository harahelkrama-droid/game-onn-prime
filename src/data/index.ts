import {
  clearRuntimeFirebaseConfig,
  getActiveFirebaseConfig,
  isFirebaseConfigured,
  parseFirebaseSnippet,
  saveRuntimeFirebaseConfig,
  type FirebaseWebConfig,
} from './firebaseAuth'
import { createLocalData } from './local'
import { createSupabaseData, isSupabaseConfigured, supabase, supabaseInitError } from './supabase'
import type { DataClient } from './types'

/**
 * Escolhe a implementação de acesso a dados:
 * - com VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY → Supabase + SMS via Firebase Auth
 * - com Firebase configurado (por .env ou colado no painel do site) → Firebase Auth real (SMS + Google + Senha)
 * - sem nenhum → modo demonstração (dados no navegador)
 */
export const data: DataClient =
  isSupabaseConfigured && supabase ? createSupabaseData(supabase) : createLocalData()

export {
  clearRuntimeFirebaseConfig,
  getActiveFirebaseConfig,
  isFirebaseConfigured,
  isSupabaseConfigured,
  parseFirebaseSnippet,
  saveRuntimeFirebaseConfig,
  supabaseInitError,
}
export type { FirebaseWebConfig }
export {
  DESIGNATED_ADMIN_EMAIL,
  DataError,
  isDesignatedAdminEmail,
  normalizeEmailInput,
  normalizePhoneInput,
} from './types'
export type * from './types'
