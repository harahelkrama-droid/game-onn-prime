import {
  clearRuntimeFirebaseConfig,
  getActiveFirebaseConfig,
  isFirebaseConfigured,
  parseFirebaseSnippet,
  saveRuntimeFirebaseConfig,
  validateFirebaseSetup,
  type FirebaseDiagnostic,
  type FirebaseWebConfig,
} from './firebaseConfig'
import { createLocalData } from './local'
import { createSupabaseData, isSupabaseConfigured, supabase, supabaseInitError } from './supabase'
import type { DataClient } from './types'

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
  validateFirebaseSetup,
}
export type { FirebaseDiagnostic, FirebaseWebConfig }
export {
  DESIGNATED_ADMIN_EMAIL,
  DataError,
  isDesignatedAdminEmail,
  normalizeEmailInput,
  normalizePhoneInput,
} from './types'
export type * from './types'
