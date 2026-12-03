import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import { validatePermanentEmail } from '../lib/emailValidation'
import {
  DataError,
  isDesignatedAdminEmail,
  normalizeEmailInput,
  normalizePhoneInput,
  type Anime,
  type AnimeBase,
  type AnimeInput,
  type AnimeStats,
  type AuthUser,
  type CompleteProfileInput,
  type DataClient,
  type OtpChannel,
  type OtpSendResult,
  type OtpVerifyResult,
  type Profile,
  type PublicUserProfile,
  type SignUpResult,
  type SiteSupportSettings,
  type VideoRequestInput,
  type VideoRequestKind,
  type WatchedAnime,
  type WatchedAnimeInput,
} from './types'

/**
 * Implementação real: autenticação e dados no Supabase.
 * O schema do banco está em supabase/schema.sql.
 */

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

function createSupabaseClient(): { client: SupabaseClient | null; error: string | null } {
  if (!supabaseUrl || !supabaseAnonKey) {
    return { client: null, error: null }
  }
  try {
    return {
      client: createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: 'pkce',
          storageKey: 'diario-animes.auth',
        },
      }),
      error: null,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { client: null, error: message }
  }
}

const created = createSupabaseClient()

/** true quando as variáveis do Supabase estão definidas e o cliente foi criado */
export const isSupabaseConfigured = created.client !== null
/** preenchido quando as variáveis existem, mas estão inválidas */
export const supabaseInitError = created.error
export const supabase = created.client

/** URL absoluta para onde o Supabase devolve o usuário depois do login social */
export function authRedirectUrl(path: string): string {
  const rawBase = import.meta.env.BASE_URL || '/'
  let base = rawBase === './' ? '/' : rawBase
  if (
    base === '/' &&
    typeof window !== 'undefined' &&
    window.location.hostname.endsWith('.github.io')
  ) {
    const firstSegment = window.location.pathname.split('/').filter(Boolean)[0]
    if (firstSegment) base = `/${firstSegment}/`
  }
  const normalized = base.endsWith('/') ? base : `${base}/`
  return `${window.location.origin}${normalized}${path}`
}

// ---------------------------------------------------------------------------
// Conversões
// ---------------------------------------------------------------------------
interface AnimeRow {
  id: string
  mal_id: number
  title: string
  title_english: string | null
  title_japanese: string | null
  synopsis?: string | null
  cover_url: string
  episodes: number | null
  year: number | null
  season: string | null
  air_status: string | null
  type: string | null
  mal_score: number | string | null
  mal_url: string | null
  genres: string[] | null
  studios: string[] | null
  owner_rating: number | string | null
  created_at: string
}

interface StatsRow {
  anime_id: string
  rating_count: number | string | null
  rating_avg: number | string | null
  request_count: number | string | null
  comment_count?: number | string | null
}

interface CommentRow {
  id: string
  anime_id: string
  user_id: string
  author_name: string
  author_avatar: string | null
  body: string
  created_at: string
}

interface WatchedRow {
  id: string
  user_id: string
  mal_id: number
  title: string
  cover_url: string
  episodes: number | null
  year: number | null
  season: string | null
  type: string | null
  mal_score: number | string | null
  score: number | null
  note: string | null
  created_at: string
}

function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function mapAnimeRow(row: AnimeRow): Anime {
  return {
    id: row.id,
    malId: row.mal_id,
    title: row.title,
    titleEnglish: row.title_english,
    titleJapanese: row.title_japanese,
    synopsis: row.synopsis ?? null,
    coverUrl: row.cover_url,
    episodes: row.episodes,
    year: row.year,
    season: row.season,
    airStatus: row.air_status,
    type: row.type,
    malScore: toNumber(row.mal_score),
    malUrl: row.mal_url,
    genres: row.genres ?? [],
    studios: row.studios ?? [],
    ownerRating: toNumber(row.owner_rating),
    createdAt: row.created_at,
  }
}

function mapWatchedRow(row: WatchedRow): WatchedAnime {
  return {
    id: row.id,
    userId: row.user_id,
    malId: row.mal_id,
    title: row.title,
    coverUrl: row.cover_url,
    episodes: row.episodes,
    year: row.year,
    season: row.season,
    type: row.type,
    malScore: toNumber(row.mal_score),
    score: row.score,
    note: row.note,
    createdAt: row.created_at,
  }
}

function toBase(anime: Anime): AnimeBase {
  const { synopsis: _synopsis, ...base } = anime
  return base
}

function mapUser(user: User): AuthUser {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const pick = (key: string): string | null => {
    const value = meta[key]
    return typeof value === 'string' && value.trim() ? value.trim() : null
  }
  const rawAge = meta.age
  const parsedAge =
    typeof rawAge === 'number'
      ? rawAge
      : typeof rawAge === 'string' && /^\d+$/.test(rawAge)
        ? Number(rawAge)
        : null

  return {
    id: user.id,
    email: user.email ?? pick('bound_email') ?? '',
    phone: user.phone ?? null,
    name:
      pick('full_name') ??
      pick('name') ??
      user.email?.split('@')[0] ??
      (user.phone ? `Usuário ${user.phone.slice(-4)}` : 'Usuário'),
    birthDate: pick('birth_date'),
    age: parsedAge,
    avatarUrl: pick('avatar_url') ?? pick('picture'),
    hasPassword: Boolean(meta.has_password),
    profileCompleted: Boolean(meta.profile_completed),
  }
}

const AUTH_MESSAGES: ReadonlyArray<readonly [RegExp, string]> = [
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/token has expired or is invalid|otp_expired|invalid otp/i, 'Código de 6 dígitos inválido ou expirado.'],
  [/email not confirmed/i, 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.'],
  [/user already registered/i, 'Esse e-mail já está cadastrado. Tente entrar.'],
  [/password should be at least/i, 'A senha precisa ter pelo menos 6 caracteres.'],
  [/too many requests|rate limit/i, 'Muitas tentativas. Aguarde um minuto e tente de novo.'],
  [/email rate limit/i, 'Muitos e-mails enviados. Aguarde alguns minutos e tente de novo.'],
  [/sms.*not.*configured|phone.*provider|unsupported phone/i, 'O envio de SMS ainda não foi configurado em Authentication → Providers → Phone no Supabase.'],
  [/provider is not enabled|unsupported provider/i, 'Esse método de login ainda não foi ativado no painel do Supabase.'],
  [/signups not allowed/i, 'Novos cadastros estão desativados no Supabase.'],
  [/failed to fetch|network/i, 'Não foi possível conectar ao Supabase. Verifique sua conexão.'],
]

function translateAuthError(message: string): string {
  for (const [pattern, translated] of AUTH_MESSAGES) {
    if (pattern.test(message)) return translated
  }
  return `Não foi possível concluir a operação. (${message})`
}

interface DbError {
  code?: string
  message: string
}

function translateDbError(error: DbError): string {
  switch (error.code) {
    case '23505':
      return 'Esse item já está salvo na lista.'
    case '42501':
      return 'Você não tem permissão para isso. Entre com a conta de administrador.'
    case '23514':
      return 'Valor inválido: verifique os limites preenchidos.'
    case '42P01':
    case 'PGRST205':
    case 'PGRST202':
      return 'O banco ainda não foi atualizado. Rode o arquivo supabase/schema.sql no SQL Editor do Supabase.'
    default:
      return `Não foi possível concluir a operação. (${error.message})`
  }
}

function throwDb(error: DbError | null): never {
  throw new DataError(error ? translateDbError(error) : 'Não foi possível concluir a operação.')
}

const ANIME_LIST_COLUMNS =
  'id, mal_id, title, title_english, title_japanese, cover_url, episodes, year, season, air_status, type, mal_score, mal_url, genres, studios, owner_rating, created_at'

const ANIME_DETAIL_COLUMNS = `${ANIME_LIST_COLUMNS}, synopsis`

export function createSupabaseData(client: SupabaseClient): DataClient {
  const auth = client.auth

  return {
    mode: 'supabase',

    // ---- autenticação ----------------------------------------------------
    async getSession() {
      const { data, error } = await auth.getSession()
      if (error) throw new DataError(translateAuthError(error.message))
      return data.session?.user ? mapUser(data.session.user) : null
    },

    onAuthChange(listener) {
      const { data } = auth.onAuthStateChange((_event, session) => {
        listener(session?.user ? mapUser(session.user) : null)
      })
      return () => {
        data.subscription.unsubscribe()
      }
    },

    async signIn(email, password) {
      const { error } = await auth.signInWithPassword({
        email: normalizeEmailInput(email),
        password,
      })
      if (error) throw new DataError(translateAuthError(error.message))
    },

    async signUp(email, password, name): Promise<SignUpResult> {
      const normalized = normalizeEmailInput(email)
      const emailErr = validatePermanentEmail(normalized)
      if (emailErr) throw new DataError(emailErr)

      const { data, error } = await auth.signUp({
        email: normalized,
        password,
        options: { data: { full_name: name.trim(), has_password: true } },
      })
      if (error) throw new DataError(translateAuthError(error.message))

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new DataError('Esse e-mail já está cadastrado. Tente entrar.')
      }

      return { needsEmailConfirmation: Boolean(data.user) && !data.session }
    },

    async signInWithGoogle() {
      const { error } = await auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: authRedirectUrl('auth/callback'),
          queryParams: { prompt: 'select_account' },
        },
      })
      if (error) throw new DataError(translateAuthError(error.message))
    },

    async sendOtpCode(channel: OtpChannel, rawTarget: string, otpOptions): Promise<OtpSendResult> {
      if (channel === 'email') {
        const target = normalizeEmailInput(rawTarget)
        const emailErr = validatePermanentEmail(target)
        if (emailErr) throw new DataError(emailErr)

        const { error } = await auth.signInWithOtp({
          email: target,
          options: { shouldCreateUser: true },
        })
        if (error) throw new DataError(translateAuthError(error.message))
        return { target }
      }

      const target = normalizePhoneInput(rawTarget)
      if (target.replace(/\D/g, '').length < 10) {
        throw new DataError('Digite um telefone válido com DDD.')
      }
      const boundEmail = otpOptions?.emailToBind
        ? normalizeEmailInput(otpOptions.emailToBind)
        : undefined
      if (boundEmail) {
        const boundErr = validatePermanentEmail(boundEmail)
        if (boundErr) throw new DataError(boundErr)
      }

      // Se o Firebase Authentication estiver configurado, usa o SMS REAL do Google (sem precisar de Twilio!)
      const fbMod = await import('./firebaseAuth')
      if (fbMod.getActiveFirebaseConfig()) {
        return fbMod.sendFirebaseRealSms(target)
      }

      const { error } = await auth.signInWithOtp({
        phone: target,
        options: {
          shouldCreateUser: true,
          channel: 'sms',
          data: boundEmail ? { bound_email: boundEmail } : undefined,
        },
      })
      if (error) throw new DataError(translateAuthError(error.message))
      return { target }
    },

    async verifyOtpCode(
      channel: OtpChannel,
      rawTarget: string,
      rawCode: string,
      otpOptions,
    ): Promise<OtpVerifyResult> {
      const token = rawCode.replace(/\D/g, '')
      if (token.length !== 6) {
        throw new DataError('Digite o código completo de 6 dígitos.')
      }

      if (channel === 'phone') {
        const fbMod = await import('./firebaseAuth')
        if (fbMod.getActiveFirebaseConfig()) {
          const fbUser = await fbMod.verifyFirebaseRealSms(rawTarget, token)
          const boundEmail = otpOptions?.emailToBind
            ? normalizeEmailInput(otpOptions.emailToBind)
            : undefined
          // garante sessão no Supabase vinculada ao usuário confirmado no Firebase
          const syntheticEmail =
            boundEmail || `${fbUser.uid.slice(0, 12)}@sms-verificado.diarioanimes.app`
          const tempSecret = `FbSms#${fbUser.uid.slice(0, 16)}`
          const signInAttempt = await auth.signInWithPassword({
            email: syntheticEmail,
            password: tempSecret,
          })
          if (signInAttempt.error) {
            const signUpAttempt = await auth.signUp({
              email: syntheticEmail,
              password: tempSecret,
              options: {
                data: {
                  phone_verified_by_firebase: normalizePhoneInput(rawTarget),
                  ...(boundEmail ? { bound_email: boundEmail } : {}),
                },
              },
            })
            if (signUpAttempt.error) {
              throw new DataError(translateAuthError(signUpAttempt.error.message))
            }
            const meta = (signUpAttempt.data.user?.user_metadata ?? {}) as Record<string, unknown>
            return { needsPasswordSetup: !meta.has_password }
          }
          const meta = (signInAttempt.data.user?.user_metadata ?? {}) as Record<string, unknown>
          return { needsPasswordSetup: !meta.has_password }
        }
      }

      const response =
        channel === 'email'
          ? await auth.verifyOtp({
              email: normalizeEmailInput(rawTarget),
              token,
              type: 'email',
            })
          : await auth.verifyOtp({
              phone: normalizePhoneInput(rawTarget),
              token,
              type: 'sms',
            })

      if (response.error) throw new DataError(translateAuthError(response.error.message))

      const meta = (response.data.user?.user_metadata ?? {}) as Record<string, unknown>
      return { needsPasswordSetup: !meta.has_password }
    },

    async signOut() {
      const { error } = await auth.signOut()
      if (error) throw new DataError(translateAuthError(error.message))
    },

    async resetPassword(email) {
      const { error } = await auth.resetPasswordForEmail(normalizeEmailInput(email), {
        redirectTo: authRedirectUrl('redefinir-senha'),
      })
      if (error) throw new DataError(translateAuthError(error.message))
    },

    async updatePassword(password, pwOptions) {
      const normalizedEmail = pwOptions?.email ? normalizeEmailInput(pwOptions.email) : undefined
      if (normalizedEmail) {
        const emailErr = validatePermanentEmail(normalizedEmail)
        if (emailErr) throw new DataError(emailErr)
      }
      const { data, error } = await auth.updateUser({
        password,
        ...(normalizedEmail ? { email: normalizedEmail } : {}),
        data: {
          has_password: true,
          ...(normalizedEmail ? { bound_email: normalizedEmail } : {}),
        },
      })
      if (error) throw new DataError(translateAuthError(error.message))

      if (data.user) {
        await client
          .from('profiles')
          .update({
            has_password: true,
            ...(normalizedEmail ? { email: normalizedEmail } : {}),
          })
          .eq('id', data.user.id)
      }
    },

    async completeRegistrationProfile(input: CompleteProfileInput) {
      const cleanName = input.name.trim()
      if (cleanName.length < 2) {
        throw new DataError('Informe seu nome completo ou apelido (mínimo 2 letras).')
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate)) {
        throw new DataError('Informe uma data de nascimento válida.')
      }
      if (!Number.isInteger(input.age) || input.age < 1 || input.age > 120) {
        throw new DataError('Informe uma idade válida.')
      }

      const normalizedEmail = input.email ? normalizeEmailInput(input.email) : undefined
      if (normalizedEmail) {
        const emailErr = validatePermanentEmail(normalizedEmail)
        if (emailErr) throw new DataError(emailErr)
      }

      if (input.password !== undefined && input.password.length < 6) {
        throw new DataError('A senha precisa ter pelo menos 6 caracteres.')
      }

      const { data: currentSession } = await auth.getUser()
      const currentEmail = currentSession.user?.email?.toLowerCase() ?? ''
      const shouldSetEmail = Boolean(normalizedEmail && normalizedEmail !== currentEmail)

      const { data, error } = await auth.updateUser({
        ...(input.password ? { password: input.password } : {}),
        ...(shouldSetEmail && normalizedEmail ? { email: normalizedEmail } : {}),
        data: {
          full_name: cleanName,
          birth_date: input.birthDate,
          age: input.age,
          profile_completed: true,
          ...(input.password ? { has_password: true } : {}),
          ...(normalizedEmail ? { bound_email: normalizedEmail } : {}),
        },
      })
      if (error) throw new DataError(translateAuthError(error.message))

      if (data.user) {
        await client
          .from('profiles')
          .update({
            display_name: cleanName,
            birth_date: input.birthDate,
            age: input.age,
            profile_completed: true,
            ...(input.password ? { has_password: true } : {}),
            ...(normalizedEmail ? { email: normalizedEmail } : {}),
          })
          .eq('id', data.user.id)
      }
    },

    async getProfile(userId: string): Promise<Profile> {
      const { data, error } = await client
        .from('profiles')
        .select('is_admin, email, has_password, display_name, birth_date, age, profile_completed')
        .eq('id', userId)
        .maybeSingle()
      if (error) throwDb(error)
      return {
        isAdmin: Boolean(data?.is_admin || isDesignatedAdminEmail(data?.email)),
        hasPassword: Boolean(data?.has_password),
        name: data?.display_name ?? null,
        birthDate: data?.birth_date ?? null,
        age: typeof data?.age === 'number' ? data.age : null,
        profileCompleted: Boolean(data?.profile_completed),
      }
    },

    async hasAnyAdmin() {
      const { data, error } = await client.rpc('has_any_admin')
      if (error) throwDb(error)
      return Boolean(data)
    },

    // ---- animes ----------------------------------------------------------
    async listAnimes() {
      const { data, error } = await client
        .from('animes')
        .select(ANIME_LIST_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(500)
      if (error) throwDb(error)
      return (data as AnimeRow[]).map((row) => toBase(mapAnimeRow(row)))
    },

    async getAnime(id) {
      const { data, error } = await client
        .from('animes')
        .select(ANIME_DETAIL_COLUMNS)
        .eq('id', id)
        .maybeSingle()
      if (error) throwDb(error)
      return data ? mapAnimeRow(data as AnimeRow) : null
    },

    async listStats() {
      const { data, error } = await client
        .from('anime_stats')
        .select('anime_id, rating_count, rating_avg, request_count, comment_count')
      if (error) throwDb(error)

      const stats: Record<string, AnimeStats> = {}
      for (const row of data as StatsRow[]) {
        stats[row.anime_id] = {
          ratingCount: toNumber(row.rating_count) ?? 0,
          ratingAvg: toNumber(row.rating_avg),
          requestCount: toNumber(row.request_count) ?? 0,
          commentCount: toNumber(row.comment_count) ?? 0,
        }
      }
      return stats
    },

    async addAnime(input: AnimeInput, ownerRating: number | null, userId: string) {
      const { data, error } = await client
        .from('animes')
        .insert({
          mal_id: input.malId,
          title: input.title,
          title_english: input.titleEnglish,
          title_japanese: input.titleJapanese,
          synopsis: input.synopsis,
          cover_url: input.coverUrl,
          episodes: input.episodes,
          year: input.year,
          season: input.season,
          air_status: input.airStatus,
          type: input.type,
          mal_score: input.malScore,
          mal_url: input.malUrl,
          genres: input.genres,
          studios: input.studios,
          owner_rating: ownerRating,
          added_by: userId,
        })
        .select(ANIME_DETAIL_COLUMNS)
        .single()
      if (error) throwDb(error)
      return mapAnimeRow(data as AnimeRow)
    },

    async deleteAnime(id) {
      const { error } = await client.from('animes').delete().eq('id', id)
      if (error) throwDb(error)
    },

    async setOwnerRating(id, score) {
      const { error } = await client.from('animes').update({ owner_rating: score }).eq('id', id)
      if (error) throwDb(error)
    },

    // ---- notas da galera -------------------------------------------------
    async listMyRatings(userId) {
      const { data, error } = await client
        .from('ratings')
        .select('anime_id, score')
        .eq('user_id', userId)
      if (error) throwDb(error)

      const mine: Record<string, number> = {}
      for (const row of data as Array<{ anime_id: string; score: number }>) {
        mine[row.anime_id] = row.score
      }
      return mine
    },

    async listAnimeRatings(animeId) {
      const { data, error } = await client
        .from('ratings')
        .select('score')
        .eq('anime_id', animeId)
        .limit(5000)
      if (error) throwDb(error)
      return (data as Array<{ score: number }>).map((row) => row.score)
    },

    async setRating(userId, animeId, score) {
      const { error } = await client.from('ratings').upsert(
        { anime_id: animeId, user_id: userId, score },
        { onConflict: 'anime_id,user_id' },
      )
      if (error) throwDb(error)
    },

    async removeRating(userId, animeId) {
      const { error } = await client
        .from('ratings')
        .delete()
        .eq('anime_id', animeId)
        .eq('user_id', userId)
      if (error) throwDb(error)
    },

    // ---- pedidos de vídeo ------------------------------------------------
    async listMyRequests(userId) {
      const { data, error } = await client
        .from('video_requests')
        .select('anime_id')
        .eq('user_id', userId)
      if (error) throwDb(error)
      return (data as Array<{ anime_id: string }>).map((row) => row.anime_id)
    },

    async listMyRequestDetails(userId) {
      const { data, error } = await client
        .from('video_requests')
        .select('anime_id, video_type, idea')
        .eq('user_id', userId)
      if (error) {
        // Fallback gracioso caso o banco antigo ainda não tenha as colunas novas
        return {}
      }
      const out: Record<string, VideoRequestInput> = {}
      for (const row of data as Array<{
        anime_id: string
        video_type?: string | null
        idea?: string | null
      }>) {
        out[row.anime_id] = {
          videoType: (row.video_type as VideoRequestKind) || 'analise',
          idea: row.idea ?? '',
        }
      }
      return out
    },

    async listAnimeVideoRequests(animeId) {
      let query = client
        .from('video_requests')
        .select('id, anime_id, user_id, author_name, video_type, idea, created_at')
        .order('created_at', { ascending: false })
        .limit(500)
      if (animeId) query = query.eq('anime_id', animeId)

      const { data, error } = await query
      if (error) {
        // Fallback caso o schema novo ainda não tenha sido rodado no Supabase
        let basicQuery = client
          .from('video_requests')
          .select('id, anime_id, user_id, created_at')
          .order('created_at', { ascending: false })
          .limit(500)
        if (animeId) basicQuery = basicQuery.eq('anime_id', animeId)
        const basic = await basicQuery
        if (basic.error) throwDb(basic.error)
        return (
          basic.data as Array<{
            id: string
            anime_id: string
            user_id: string
            created_at: string
          }>
        ).map((row) => ({
          id: row.id,
          animeId: row.anime_id,
          userId: row.user_id,
          authorName: 'Otaku',
          videoType: 'analise' as VideoRequestKind,
          idea: '',
          createdAt: row.created_at,
        }))
      }

      return (
        data as Array<{
          id: string
          anime_id: string
          user_id: string
          author_name?: string | null
          video_type?: string | null
          idea?: string | null
          created_at: string
        }>
      ).map((row) => ({
        id: row.id,
        animeId: row.anime_id,
        userId: row.user_id,
        authorName: row.author_name || 'Otaku',
        videoType: ((row.video_type as VideoRequestKind) || 'analise'),
        idea: row.idea ?? '',
        createdAt: row.created_at,
      }))
    },

    async setRequest(userId, animeId, requested, detail) {
      if (requested) {
        const cleanIdea = (detail?.idea ?? '').trim().slice(0, 500)
        const videoType: VideoRequestKind = detail?.videoType ?? 'analise'
        const authorName = detail?.authorName?.trim() || 'Otaku'

        const { error } = await client.from('video_requests').upsert(
          {
            anime_id: animeId,
            user_id: userId,
            author_name: authorName,
            video_type: videoType,
            idea: cleanIdea || null,
          },
          { onConflict: 'anime_id,user_id' },
        )
        if (error) {
          // Fallback para tabela sem as colunas novas
          const basic = await client
            .from('video_requests')
            .insert({ anime_id: animeId, user_id: userId })
          if (basic.error && basic.error.code !== '23505') throwDb(basic.error)
        }
        return
      }

      const { error } = await client
        .from('video_requests')
        .delete()
        .eq('anime_id', animeId)
        .eq('user_id', userId)
      if (error) throwDb(error)
    },

    // ---- financiamento / LivePix -----------------------------------------
    async getSupportSettings(): Promise<SiteSupportSettings> {
      const defaultSettings: SiteSupportSettings = {
        livepixUrl: import.meta.env.VITE_LIVEPIX_URL?.trim() || '',
        supportMessage:
          'Curtiu o Meu Diário de Animes? Apoie pelo LivePix para manter o projeto no ar, trazer novas melhorias e impulsionar os próximos vídeos!',
        monthlyGoalBrl: 150,
      }
      try {
        const { data, error } = await client
          .from('site_settings')
          .select('livepix_url, support_message, monthly_goal_brl')
          .eq('id', 1)
          .maybeSingle()
        if (!error && data) {
          return {
            livepixUrl: (data.livepix_url as string) || defaultSettings.livepixUrl,
            supportMessage:
              (data.support_message as string) || defaultSettings.supportMessage,
            monthlyGoalBrl:
              typeof data.monthly_goal_brl === 'number' ? data.monthly_goal_brl : null,
          }
        }
      } catch {
        // segue para fallback localStorage
      }
      try {
        const cached = localStorage.getItem('diario-animes:support-settings:v1')
        if (cached) return { ...defaultSettings, ...JSON.parse(cached) }
      } catch {
        // ignora
      }
      return defaultSettings
    },

    async updateSupportSettings(nextSettings: SiteSupportSettings): Promise<SiteSupportSettings> {
      const cleanUrl = nextSettings.livepixUrl.trim()
      if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
        throw new DataError(
          'Informe o link completo começando com https:// (ex.: https://livepix.gg/seunome).',
        )
      }
      const normalized: SiteSupportSettings = {
        livepixUrl: cleanUrl,
        supportMessage:
          nextSettings.supportMessage.trim().slice(0, 400) ||
          'Apoie pelo LivePix para manter o site no ar, financiar melhorias e impulsionar novos vídeos!',
        monthlyGoalBrl:
          nextSettings.monthlyGoalBrl && nextSettings.monthlyGoalBrl > 0
            ? Math.round(nextSettings.monthlyGoalBrl)
            : null,
      }
      try {
        localStorage.setItem(
          'diario-animes:support-settings:v1',
          JSON.stringify(normalized),
        )
      } catch {
        // ignora
      }
      const { error } = await client.from('site_settings').upsert(
        {
          id: 1,
          livepix_url: normalized.livepixUrl,
          support_message: normalized.supportMessage,
          monthly_goal_brl: normalized.monthlyGoalBrl,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      )
      // Se a tabela site_settings ainda não existir no banco antigo, mantém salvo localmente sem quebrar
      if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
        throwDb(error)
      }
      return normalized
    },

    // ---- comentários -----------------------------------------------------
    async listComments(animeId) {
      const { data, error } = await client
        .from('comments')
        .select('id, anime_id, user_id, author_name, author_avatar, body, created_at')
        .eq('anime_id', animeId)
        .order('created_at', { ascending: false })
        .limit(200)
      if (error) throwDb(error)
      return (data as CommentRow[]).map((row) => ({
        id: row.id,
        animeId: row.anime_id,
        userId: row.user_id,
        authorName: row.author_name,
        authorAvatar: row.author_avatar,
        body: row.body,
        createdAt: row.created_at,
      }))
    },

    async addComment(user, animeId, body) {
      const trimmed = body.trim()
      if (!trimmed) throw new DataError('Escreva um comentário antes de enviar.')
      if (trimmed.length > 1000) {
        throw new DataError('O comentário pode ter no máximo 1000 caracteres.')
      }
      const { data, error } = await client
        .from('comments')
        .insert({
          anime_id: animeId,
          user_id: user.id,
          author_name: user.name || 'Otaku',
          author_avatar: user.avatarUrl,
          body: trimmed,
        })
        .select('id, anime_id, user_id, author_name, author_avatar, body, created_at')
        .single()
      if (error) throwDb(error)
      const row = data as CommentRow
      return {
        id: row.id,
        animeId: row.anime_id,
        userId: row.user_id,
        authorName: row.author_name,
        authorAvatar: row.author_avatar,
        body: row.body,
        createdAt: row.created_at,
      }
    },

    async deleteComment(commentId) {
      const { error } = await client.from('comments').delete().eq('id', commentId)
      if (error) throwDb(error)
    },

    // ---- lista pessoal compartilhável ("Animes que já vi") ---------------
    async getPublicProfile(userId): Promise<PublicUserProfile | null> {
      const { data, error } = await client
        .from('public_profiles')
        .select('id, display_name, avatar_url, is_admin')
        .eq('id', userId)
        .maybeSingle()
      if (error) throwDb(error)
      if (!data) return null
      return {
        id: data.id as string,
        name: (data.display_name as string) || 'Otaku',
        avatarUrl: (data.avatar_url as string | null) ?? null,
        isAdmin: Boolean(data.is_admin),
      }
    },

    async listWatchedAnimes(userId) {
      const { data, error } = await client
        .from('watched_animes')
        .select(
          'id, user_id, mal_id, title, cover_url, episodes, year, season, type, mal_score, score, note, created_at',
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(500)
      if (error) throwDb(error)
      return (data as WatchedRow[]).map(mapWatchedRow)
    },

    async upsertWatchedAnime(userId, input: WatchedAnimeInput) {
      const { data, error } = await client
        .from('watched_animes')
        .upsert(
          {
            user_id: userId,
            mal_id: input.malId,
            title: input.title,
            cover_url: input.coverUrl,
            episodes: input.episodes,
            year: input.year,
            season: input.season,
            type: input.type,
            mal_score: input.malScore,
            score: input.score,
            note: input.note?.trim() ? input.note.trim().slice(0, 280) : null,
          },
          { onConflict: 'user_id,mal_id' },
        )
        .select(
          'id, user_id, mal_id, title, cover_url, episodes, year, season, type, mal_score, score, note, created_at',
        )
        .single()
      if (error) throwDb(error)
      return mapWatchedRow(data as WatchedRow)
    },

    async removeWatchedAnime(userId, malId) {
      const { error } = await client
        .from('watched_animes')
        .delete()
        .eq('user_id', userId)
        .eq('mal_id', malId)
      if (error) throwDb(error)
    },
  }
}
