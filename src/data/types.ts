/**
 * Tipos e utilidades compartilhados entre as implementações de acesso a dados
 * (Supabase em produção e armazenamento local no modo demonstração).
 */

/** E-mail oficial do administrador do diário (liberado automaticamente). */
export const DESIGNATED_ADMIN_EMAIL = 'harahellima@gmail.com'

/**
 * Normaliza o e-mail e aceita tanto "harahellima@gmail" quanto "harahellima@gmail.com",
 * completando ".com" quando alguém digita "@gmail" sem o domínio final.
 */
export function normalizeEmailInput(raw: string): string {
  const trimmed = raw.trim().toLowerCase()
  if (trimmed.endsWith('@gmail')) return `${trimmed}.com`
  return trimmed
}

export function isDesignatedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return normalizeEmailInput(email) === DESIGNATED_ADMIN_EMAIL
}

/** Normaliza telefone (aceita DDI +55 por padrão quando digitado só DDD + número). */
export function normalizePhoneInput(raw: string): string {
  const trimmed = raw.trim()
  const hasPlus = trimmed.startsWith('+')
  const digits = trimmed.replace(/\D/g, '')
  if (!digits) return ''
  if (hasPlus) return `+${digits}`
  if (digits.length === 10 || digits.length === 11) return `+55${digits}`
  return `+${digits}`
}

export type OtpChannel = 'email' | 'phone'

export interface OtpSendResult {
  target: string
  /** preenchido apenas no modo demonstração para exibir o código de 6 dígitos na tela */
  demoCode?: string
}

export interface OtpVerifyResult {
  /** true quando o usuário ainda precisa criar a senha para acessar com e-mail/senha */
  needsPasswordSetup: boolean
}

export interface AnimeInput {
  malId: number
  title: string
  titleEnglish: string | null
  titleJapanese: string | null
  synopsis: string | null
  coverUrl: string
  episodes: number | null
  year: number | null
  season: string | null
  airStatus: string | null
  type: string | null
  malScore: number | null
  malUrl: string | null
  genres: string[]
  studios: string[]
}

export interface AnimeBase {
  id: string
  malId: number
  title: string
  titleEnglish: string | null
  titleJapanese: string | null
  coverUrl: string
  episodes: number | null
  year: number | null
  season: string | null
  airStatus: string | null
  type: string | null
  malScore: number | null
  malUrl: string | null
  genres: string[]
  studios: string[]
  /** "Minha nota" — nota do dono do diário (0 a 10) */
  ownerRating: number | null
  createdAt: string
}

export interface Anime extends AnimeBase {
  synopsis: string | null
}

export interface AnimeStats {
  ratingCount: number
  ratingAvg: number | null
  requestCount: number
  commentCount?: number
}

/** Item da listagem, já combinado com estatísticas e dados do usuário logado */
export interface AnimeListItem extends AnimeBase {
  stats: AnimeStats
  myRating: number | null
  myRequest: boolean
  myRequestDetail?: VideoRequestInput | null
}

export type VideoRequestKind =
  | 'analise'
  | 'comparacao'
  | 'teorias'
  | 'resumo'
  | 'personagens'
  | 'outro'

export interface VideoRequestInput {
  videoType: VideoRequestKind
  idea: string
}

export interface VideoRequestEntry {
  id: string
  animeId: string
  userId: string
  authorName: string
  videoType: VideoRequestKind
  idea: string
  createdAt: string
}

export interface SiteSupportSettings {
  livepixUrl: string
  supportMessage: string
  monthlyGoalBrl: number | null
}

export interface AnimeComment {
  id: string
  animeId: string
  userId: string
  authorName: string
  authorAvatar: string | null
  body: string
  createdAt: string
}

export interface WatchedAnimeInput {
  malId: number
  title: string
  coverUrl: string
  episodes: number | null
  year: number | null
  season: string | null
  type: string | null
  malScore: number | null
  score: number | null
  note: string | null
}

export interface WatchedAnime extends WatchedAnimeInput {
  id: string
  userId: string
  createdAt: string
}

export interface PublicUserProfile {
  id: string
  name: string
  avatarUrl: string | null
  isAdmin: boolean
}

export interface AuthUser {
  id: string
  email: string
  phone?: string | null
  name: string
  birthDate?: string | null
  age?: number | null
  avatarUrl: string | null
  hasPassword?: boolean
  profileCompleted?: boolean
}

export interface Profile {
  isAdmin: boolean
  hasPassword?: boolean
  name?: string | null
  birthDate?: string | null
  age?: number | null
  profileCompleted?: boolean
}

export interface CompleteProfileInput {
  name: string
  birthDate: string
  age: number
  email?: string
  password?: string
}

export class DataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DataError'
  }
}

export type AuthListener = (user: AuthUser | null) => void

export interface SignUpResult {
  /** true quando o Supabase exige confirmação do e-mail antes do primeiro login */
  needsEmailConfirmation: boolean
}

export interface DataClient {
  readonly mode: 'supabase' | 'demo'

  // ---- autenticação ----
  getSession(): Promise<AuthUser | null>
  onAuthChange(listener: AuthListener): () => void
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string, name: string): Promise<SignUpResult>
  signInWithGoogle(): Promise<void>
  /** Envia código de 6 dígitos por e-mail ou SMS (sem pedir senha) */
  sendOtpCode(
    channel: OtpChannel,
    target: string,
    options?: { emailToBind?: string },
  ): Promise<OtpSendResult>
  /** Valida o código de 6 dígitos e abre a sessão */
  verifyOtpCode(
    channel: OtpChannel,
    target: string,
    code: string,
    options?: { emailToBind?: string },
  ): Promise<OtpVerifyResult>
  signOut(): Promise<void>
  resetPassword(email: string): Promise<void>
  /** Define/atualiza a senha (e opcionalmente vincula o e-mail se entrou por telefone) */
  updatePassword(password: string, options?: { email?: string }): Promise<void>
  /** Salva nome, data de nascimento, idade (e opcionalmente senha/e-mail) após confirmar a conta */
  completeRegistrationProfile(input: CompleteProfileInput): Promise<void>
  getProfile(userId: string): Promise<Profile>
  hasAnyAdmin(): Promise<boolean>

  // ---- animes ----
  listAnimes(): Promise<AnimeBase[]>
  getAnime(id: string): Promise<Anime | null>
  listStats(): Promise<Record<string, AnimeStats>>
  addAnime(input: AnimeInput, ownerRating: number | null, userId: string): Promise<Anime>
  deleteAnime(id: string): Promise<void>
  setOwnerRating(id: string, score: number | null): Promise<void>

  // ---- notas da galera ----
  listMyRatings(userId: string): Promise<Record<string, number>>
  listAnimeRatings(animeId: string): Promise<number[]>
  setRating(userId: string, animeId: string, score: number): Promise<void>
  removeRating(userId: string, animeId: string): Promise<void>

  // ---- pedidos de vídeo ----
  listMyRequests(userId: string): Promise<string[]>
  listMyRequestDetails?(userId: string): Promise<Record<string, VideoRequestInput>>
  listAnimeVideoRequests(animeId?: string): Promise<VideoRequestEntry[]>
  setRequest(
    userId: string,
    animeId: string,
    requested: boolean,
    detail?: VideoRequestInput & { authorName?: string },
  ): Promise<void>

  // ---- financiamento / LivePix ----
  getSupportSettings(): Promise<SiteSupportSettings>
  updateSupportSettings(settings: SiteSupportSettings): Promise<SiteSupportSettings>

  // ---- comentários ----
  listComments(animeId: string): Promise<AnimeComment[]>
  addComment(user: AuthUser, animeId: string, body: string): Promise<AnimeComment>
  deleteComment(commentId: string, userId: string, isAdmin: boolean): Promise<void>

  // ---- lista pessoal compartilhável ("Animes que já vi") ----
  getPublicProfile(userId: string): Promise<PublicUserProfile | null>
  listWatchedAnimes(userId: string): Promise<WatchedAnime[]>
  upsertWatchedAnime(userId: string, input: WatchedAnimeInput): Promise<WatchedAnime>
  removeWatchedAnime(userId: string, malId: number): Promise<void>

  // ---- extras ----
  /** Só existe no modo demonstração: preenche a lista com animes de exemplo. */
  seedDemo?(): Promise<number>
}
