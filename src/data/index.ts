import { createLocalData } from './local'
import { createSupabaseData, isSupabaseConfigured, supabase, supabaseInitError } from './supabase'
import type { DataClient } from './types'

/**
 * Escolhe a implementação de acesso a dados:
 * - com VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY → Supabase (produção)
 * - sem elas → modo demonstração (dados no navegador)
 */
export const data: DataClient =
  isSupabaseConfigured && supabase ? createSupabaseData(supabase) : createLocalData()

export { isSupabaseConfigured, supabaseInitError }
export {
  DESIGNATED_ADMIN_EMAIL,
  DataError,
  isDesignatedAdminEmail,
  normalizeEmailInput,
  normalizePhoneInput,
} from './types'
export type * from './types'
