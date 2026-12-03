import { uid } from '../lib/cn'
import { validatePermanentEmail } from '../lib/emailValidation'
import { jikanToAnimeInput, searchAnime, type JikanAnime } from '../lib/jikan'
let firebaseModulePromise: Promise<typeof import('./firebaseAuth')> | null = null
function loadFirebaseModule() {
  if (!firebaseModulePromise) {
    firebaseModulePromise = import('./firebaseAuth')
  }
  return firebaseModulePromise
}

function hasAnyFirebaseConfigSync(): boolean {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim() ?? ''
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? ''
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() ?? ''
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim() ?? ''
  if (apiKey && authDomain && projectId && appId) return true
  try {
    if (typeof localStorage === 'undefined') return false
    const raw = localStorage.getItem('diario-animes:firebase-config:v1')
    return Boolean(raw && raw.includes('apiKey'))
  } catch {
    return false
  }
}
import {
  DataError,
  isDesignatedAdminEmail,
  normalizeEmailInput,
  normalizePhoneInput,
  type Anime,
  type AnimeBase,
  type AnimeComment,
  type AnimeInput,
  type AnimeStats,
  type AuthListener,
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
  type VideoRequestEntry,
  type VideoRequestInput,
  type VideoRequestKind,
  type WatchedAnime,
  type WatchedAnimeInput,
} from './types'

/**
 * Implementação de demonstração: guarda tudo no localStorage do navegador.
 * É usada quando VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY não estão definidas.
 *
 * O e-mail do dono (harahellima@gmail.com / harahellima@gmail) recebe
 * automaticamente o perfil de administrador.
 */

const STORAGE_KEY = 'diario-animes:demo:v1'

interface DemoUser extends AuthUser {
  isAdmin: boolean
  hasPassword: boolean
  /** hash simbólico apenas para validar senha criada no modo demonstração */
  passwordValue?: string
}

interface PendingOtp {
  channel: OtpChannel
  target: string
  code: string
  expiresAt: number
  emailToBind?: string
}

interface DemoState {
  /** chaveada por user.id */
  users: Record<string, DemoUser>
  sessionUserId: string | null
  animes: Anime[]
  /** animeId → userId → nota */
  ratings: Record<string, Record<string, number>>
  /** animeId → lista de userIds que pediram vídeo */
  requests: Record<string, string[]>
  /** animeId → userId → detalhes do pedido de vídeo */
  requestDetails: Record<string, Record<string, VideoRequestEntry>>
  /** configuração do LivePix / apoio */
  supportSettings: SiteSupportSettings
  /** animeId → lista de comentários */
  comments: Record<string, AnimeComment[]>
  /** userId → lista de animes assistidos */
  watched: Record<string, WatchedAnime[]>
  /** chave do alvo (email ou telefone) → código OTP pendente */
  otps: Record<string, PendingOtp>
}

export interface LocalDataOptions {
  /** armazenamento (permite trocar em testes); null desativa a persistência em localStorage */
  storage?: Storage | null
  /** busca usada para criar os exemplos (permite trocar em testes) */
  search?: (query: string) => Promise<JikanAnime[]>
  /** código fixo de OTP para testes (padrão: código aleatório de 6 dígitos) */
  fixedOtpCode?: string
}

const DEFAULT_SUPPORT_SETTINGS: SiteSupportSettings = {
  livepixUrl: import.meta.env.VITE_LIVEPIX_URL?.trim() || '',
  supportMessage:
    'Curtiu o Meu Diário de Animes? Apoie pelo LivePix para manter o projeto no ar, trazer novas melhorias e impulsionar os próximos vídeos!',
  monthlyGoalBrl: 150,
}

function emptyState(): DemoState {
  return {
    users: {},
    sessionUserId: null,
    animes: [],
    ratings: {},
    requests: {},
    requestDetails: {},
    supportSettings: { ...DEFAULT_SUPPORT_SETTINGS },
    comments: {},
    watched: {},
    otps: {},
  }
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function toBase(anime: Anime): AnimeBase {
  const { synopsis: _synopsis, ...base } = anime
  return base
}

function assertScore(score: number): void {
  if (!Number.isInteger(score) || score < 0 || score > 10) {
    throw new DataError('A nota precisa ser um número inteiro de 0 a 10.')
  }
}

function generateSixDigitCode(): string {
  const value = Math.floor(100000 + Math.random() * 900000)
  return String(value)
}

function toAuthUser(user: DemoUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone ?? null,
    name: user.name,
    birthDate: user.birthDate ?? null,
    age: user.age ?? null,
    avatarUrl: user.avatarUrl,
    hasPassword: user.hasPassword,
    profileCompleted: Boolean(user.profileCompleted),
  }
}

const DEMO_SEEDS: ReadonlyArray<{
  query: string
  ownerRating: number
  votes: number[]
  requests: number
}> = [
  { query: 'Frieren', ownerRating: 9.6, votes: [9, 10, 9, 8, 10, 9], requests: 4 },
  { query: 'Fullmetal Alchemist: Brotherhood', ownerRating: 9.8, votes: [10, 9, 10, 10, 9, 10, 9, 10], requests: 3 },
  { query: 'Attack on Titan', ownerRating: 9.2, votes: [9, 8, 9, 10, 8, 9, 9], requests: 2 },
  { query: 'One Piece', ownerRating: 8.9, votes: [9, 8, 9, 8, 9, 10, 8, 9], requests: 5 },
  { query: 'Demon Slayer', ownerRating: 8.7, votes: [8, 9, 8, 7, 9, 8], requests: 2 },
  { query: 'Jujutsu Kaisen', ownerRating: 8.8, votes: [8, 9, 7, 8, 9], requests: 3 },
  { query: 'Cowboy Bebop', ownerRating: 9.4, votes: [9, 10, 9, 8, 9], requests: 1 },
  { query: 'Steins;Gate', ownerRating: 9.5, votes: [9, 10, 9, 9, 10, 8], requests: 2 },
]

export function createLocalData(options: LocalDataOptions = {}): DataClient {
  const storage = options.storage === undefined ? defaultStorage() : options.storage
  const useFirebase = options.storage === undefined && hasAnyFirebaseConfigSync()
  const search =
    options.search ?? (async (query: string) => (await searchAnime(query, 1)).items)
  const authListeners = new Set<AuthListener>()
  let memoryFallback: DemoState | null = null

  function normalizeUsersMap(rawUsers: Record<string, DemoUser> | undefined): Record<string, DemoUser> {
    if (!rawUsers) return {}
    const out: Record<string, DemoUser> = {}
    for (const user of Object.values(rawUsers)) {
      if (!user?.id) continue
      const email = user.email ? normalizeEmailInput(user.email) : ''
      out[user.id] = {
        ...user,
        email,
        isAdmin: Boolean(user.isAdmin) || isDesignatedAdminEmail(email),
        hasPassword: Boolean(user.hasPassword),
      }
    }
    return out
  }

  function read(): DemoState {
    if (!storage) {
      if (!memoryFallback) memoryFallback = emptyState()
      return memoryFallback
    }
    try {
      const raw = storage.getItem(STORAGE_KEY)
      if (!raw) return emptyState()
      const parsed = JSON.parse(raw) as Partial<DemoState>
      const users = normalizeUsersMap(parsed.users)
      let sessionUserId = parsed.sessionUserId ?? null
      if (sessionUserId && !users[sessionUserId]) {
        // migração caso sessionUserId antigo fosse o próprio email
        const byEmail = Object.values(users).find((u) => u.email === sessionUserId)
        sessionUserId = byEmail?.id ?? null
      }
      return {
        users,
        sessionUserId,
        animes: Array.isArray(parsed.animes) ? parsed.animes : [],
        ratings: parsed.ratings ?? {},
        requests: parsed.requests ?? {},
        requestDetails: parsed.requestDetails ?? {},
        supportSettings: {
          ...DEFAULT_SUPPORT_SETTINGS,
          ...(parsed.supportSettings ?? {}),
        },
        comments: parsed.comments ?? {},
        watched: parsed.watched ?? {},
        otps: parsed.otps ?? {},
      }
    } catch {
      return emptyState()
    }
  }

  function write(state: DemoState): void {
    if (!storage) {
      memoryFallback = state
      return
    }
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      memoryFallback = state
    }
  }

  function currentUser(state: DemoState): DemoUser | null {
    if (!state.sessionUserId) return null
    return state.users[state.sessionUserId] ?? null
  }

  function findByEmail(state: DemoState, email: string): DemoUser | undefined {
    const normalized = normalizeEmailInput(email)
    return Object.values(state.users).find((u) => u.email === normalized)
  }

  function findByPhone(state: DemoState, phone: string): DemoUser | undefined {
    const normalized = normalizePhoneInput(phone)
    return Object.values(state.users).find((u) => u.phone === normalized)
  }

  function emitAuth(user: DemoUser | null): void {
    const mapped = user ? toAuthUser(user) : null
    for (const listener of authListeners) {
      listener(mapped)
    }
  }

  function toAnime(input: AnimeInput, ownerRating: number | null): Anime {
    return {
      id: uid(),
      ...input,
      ownerRating,
      createdAt: new Date().toISOString(),
    }
  }

  function requireAnime(state: DemoState, id: string): Anime {
    const anime = state.animes.find((item) => item.id === id)
    if (!anime) throw new DataError('Anime não encontrado na lista.')
    return anime
  }

  return {
    mode: useFirebase ? 'supabase' : 'demo',

    // ---- autenticação ----------------------------------------------------
    async getSession() {
      const user = currentUser(read())
      return user ? toAuthUser(user) : null
    },

    onAuthChange(listener) {
      authListeners.add(listener)
      return () => {
        authListeners.delete(listener)
      }
    },

    async signIn(email, password) {
      const normalized = normalizeEmailInput(email)
      if (useFirebase) {
        try {
          const { firebaseSignInEmailPassword } = await loadFirebaseModule()
          const fbUser = await firebaseSignInEmailPassword(normalized, password)
          const state = read()
          let user = findByEmail(state, normalized) ?? state.users[fbUser.uid]
          if (!user) {
            user = {
              id: fbUser.uid,
              email: normalized,
              phone: fbUser.phoneNumber ?? null,
              name: fbUser.displayName || normalized.split('@')[0] || 'Usuário',
              avatarUrl: fbUser.photoURL ?? null,
              isAdmin: isDesignatedAdminEmail(normalized),
              hasPassword: true,
              profileCompleted: true,
            }
            state.users[user.id] = user
          }
          state.sessionUserId = user.id
          write(state)
          emitAuth(user)
          return
        } catch (err) {
          // se ainda não existia senha no Firebase mas existe sessão confirmada localmente, cai na validação local abaixo
          const localMatch = findByEmail(read(), normalized)
          if (!localMatch) throw err
        }
      }

      const state = read()
      const user = findByEmail(state, normalized)
      if (!user) {
        if (isDesignatedAdminEmail(normalized)) {
          throw new DataError(
            'Sua conta de administrador ainda não tem senha. Use a opção "Código de 6 dígitos" para receber o código e criar sua senha.',
          )
        }
        throw new DataError('E-mail ou senha incorretos.')
      }
      if (!user.hasPassword) {
        throw new DataError(
          'Esta conta ainda não tem senha cadastrada. Entre com o código de 6 dígitos para criar sua senha.',
        )
      }
      if (user.passwordValue && user.passwordValue !== password) {
        throw new DataError('E-mail ou senha incorretos.')
      }
      state.sessionUserId = user.id
      write(state)
      emitAuth(user)
    },

    async signUp(email, password, name): Promise<SignUpResult> {
      const state = read()
      const normalized = normalizeEmailInput(email)
      const emailErr = validatePermanentEmail(normalized)
      if (emailErr) throw new DataError(emailErr)

      if (findByEmail(state, normalized)) {
        throw new DataError('Esse e-mail já está cadastrado. Tente entrar.')
      }

      let id = uid()
      if (useFirebase) {
        const { firebaseCreateEmailPassword } = await loadFirebaseModule()
        const fbUser = await firebaseCreateEmailPassword(normalized, password, name.trim())
        id = fbUser.uid
      }

      const hasAdmin = Object.values(state.users).some((user) => user.isAdmin)
      const user: DemoUser = {
        id,
        email: normalized,
        phone: null,
        name: name.trim() || normalized.split('@')[0] || 'Usuário',
        birthDate: null,
        age: null,
        avatarUrl: null,
        isAdmin: isDesignatedAdminEmail(normalized) || !hasAdmin,
        hasPassword: true,
        profileCompleted: true,
        passwordValue: password,
      }
      state.users[user.id] = user
      state.sessionUserId = user.id
      write(state)
      emitAuth(user)
      return { needsEmailConfirmation: false }
    },

    async signInWithGoogle() {
      if (useFirebase) {
        const { firebaseSignInGoogle } = await loadFirebaseModule()
        const fbUser = await firebaseSignInGoogle()
        const state = read()
        const email = normalizeEmailInput(fbUser.email ?? '')
        let user = (email ? findByEmail(state, email) : undefined) ?? state.users[fbUser.uid]
        if (!user) {
          user = {
            id: fbUser.uid,
            email,
            phone: fbUser.phoneNumber ?? null,
            name: fbUser.displayName || (email ? email.split('@')[0] : 'Usuário'),
            avatarUrl: fbUser.photoURL ?? null,
            isAdmin: isDesignatedAdminEmail(email),
            hasPassword: false,
            profileCompleted: true,
          }
          state.users[user.id] = user
        }
        state.sessionUserId = user.id
        write(state)
        emitAuth(user)
        return
      }

      throw new DataError(
        'Para entrar com Google ou enviar SMS real, clique em "Ativar Firebase / SMS real" no topo da página.',
      )
    },

    async sendOtpCode(channel, rawTarget, otpOptions): Promise<OtpSendResult> {
      const state = read()
      const target =
        channel === 'email' ? normalizeEmailInput(rawTarget) : normalizePhoneInput(rawTarget)

      if (channel === 'email') {
        const emailErr = validatePermanentEmail(target)
        if (emailErr) throw new DataError(emailErr)
      }
      if (channel === 'phone' && target.replace(/\D/g, '').length < 10) {
        throw new DataError('Digite um telefone válido com DDD (ex.: 41 99999-9999).')
      }

      const emailToBind = otpOptions?.emailToBind
        ? normalizeEmailInput(otpOptions.emailToBind)
        : undefined
      if (emailToBind) {
        const boundErr = validatePermanentEmail(emailToBind)
        if (boundErr) throw new DataError(boundErr)
      }

      // Quando o Firebase está conectado e o canal é SMS, dispara o SMS REAL do Google!
      if (useFirebase && channel === 'phone' && !options.fixedOtpCode) {
        const { sendFirebaseRealSms } = await loadFirebaseModule()
        const real = await sendFirebaseRealSms(target)
        state.otps[`${channel}:${real.target}`] = {
          channel,
          target: real.target,
          code: '__FIREBASE_REAL_SMS__',
          expiresAt: Date.now() + 10 * 60 * 1000,
          emailToBind,
        }
        write(state)
        return { target: real.target }
      }

      const code = options.fixedOtpCode ?? generateSixDigitCode()
      state.otps[`${channel}:${target}`] = {
        channel,
        target,
        code,
        expiresAt: Date.now() + 10 * 60 * 1000,
        emailToBind,
      }
      write(state)

      return { target, demoCode: code }
    },

    async verifyOtpCode(channel, rawTarget, rawCode, otpOptions): Promise<OtpVerifyResult> {
      const state = read()
      const target =
        channel === 'email' ? normalizeEmailInput(rawTarget) : normalizePhoneInput(rawTarget)
      const code = rawCode.replace(/\D/g, '')

      if (code.length !== 6) {
        throw new DataError('Digite o código completo de 6 dígitos.')
      }

      const key = `${channel}:${target}`
      const pending = state.otps[key]
      const boundEmail = otpOptions?.emailToBind
        ? normalizeEmailInput(otpOptions.emailToBind)
        : pending?.emailToBind

      let firebaseUid: string | null = null
      if (useFirebase && channel === 'phone' && pending?.code === '__FIREBASE_REAL_SMS__') {
        const { verifyFirebaseRealSms } = await loadFirebaseModule()
        const fbUser = await verifyFirebaseRealSms(target, code)
        firebaseUid = fbUser.uid
        delete state.otps[key]
      } else {
        if (!pending || pending.expiresAt < Date.now() || pending.code !== code) {
          throw new DataError('Código inválido ou expirado. Peça um novo código.')
        }
        delete state.otps[key]
      }

      let user =
        channel === 'email'
          ? findByEmail(state, target)
          : findByPhone(state, target) ?? (boundEmail ? findByEmail(state, boundEmail) : undefined)

      if (!user) {
        const email = channel === 'email' ? target : boundEmail ?? ''
        const isAdmin = isDesignatedAdminEmail(email)
        user = {
          id: firebaseUid ?? uid(),
          email,
          phone: channel === 'phone' ? target : null,
          name:
            (email ? email.split('@')[0] : null) ??
            (isAdmin ? 'Harahel' : `Usuário ${target.slice(-4)}`),
          avatarUrl: null,
          isAdmin,
          hasPassword: false,
        }
        state.users[user.id] = user
      } else {
        if (channel === 'phone' && !user.phone) user.phone = target
        if (boundEmail && !user.email) user.email = boundEmail
        if (isDesignatedAdminEmail(user.email)) user.isAdmin = true
      }

      state.sessionUserId = user.id
      write(state)
      emitAuth(user)

      return { needsPasswordSetup: !user.hasPassword }
    },

    async signOut() {
      if (useFirebase) {
        const { firebaseLogout } = await loadFirebaseModule()
        await firebaseLogout()
      }
      const state = read()
      state.sessionUserId = null
      write(state)
      emitAuth(null)
    },

    async resetPassword(email) {
      if (useFirebase) {
        const { firebaseSendPasswordReset } = await loadFirebaseModule()
        await firebaseSendPasswordReset(email)
        return
      }
      throw new DataError(
        'No modo demonstração, use "Código de 6 dígitos" na tela de login para criar uma nova senha.',
      )
    },

    async updatePassword(password, pwOptions) {
      if (password.length < 6) {
        throw new DataError('A senha precisa ter pelo menos 6 caracteres.')
      }
      const state = read()
      const user = currentUser(state)
      if (!user) throw new DataError('Sessão expirada. Entre novamente.')

      if (pwOptions?.email) {
        const normalized = normalizeEmailInput(pwOptions.email)
        const emailErr = validatePermanentEmail(normalized)
        if (emailErr) throw new DataError(emailErr)
        const existing = findByEmail(state, normalized)
        if (existing && existing.id !== user.id) {
          throw new DataError('Esse e-mail já está vinculado a outra conta.')
        }
        user.email = normalized
        if (isDesignatedAdminEmail(normalized)) user.isAdmin = true
        if (!user.name || user.name.startsWith('Usuário ')) {
          user.name = normalized.split('@')[0] || user.name
        }
      }

      user.hasPassword = true
      user.passwordValue = password
      if (useFirebase) {
        const { firebaseSyncUserCredentials, firebaseCreateEmailPassword } =
          await loadFirebaseModule()
        await firebaseSyncUserCredentials({
          email: user.email || undefined,
          password,
        })
        if (user.email) {
          try {
            await firebaseCreateEmailPassword(user.email, password, user.name)
          } catch {
            // conta e-mail já criada ou vinculada
          }
        }
      }
      write(state)
      emitAuth(user)
    },

    async completeRegistrationProfile(input: CompleteProfileInput) {
      const cleanName = input.name.trim()
      if (cleanName.length < 2) {
        throw new DataError('Informe seu nome ou apelido (mínimo 2 letras).')
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate)) {
        throw new DataError('Informe uma data de nascimento válida.')
      }
      if (!Number.isInteger(input.age) || input.age < 1 || input.age > 120) {
        throw new DataError('Informe uma idade válida.')
      }
      if (input.password !== undefined && input.password.length < 6) {
        throw new DataError('A senha precisa ter pelo menos 6 caracteres.')
      }

      const state = read()
      const user = currentUser(state)
      if (!user) throw new DataError('Sessão expirada. Confirme sua conta novamente.')

      if (input.email) {
        const normalized = normalizeEmailInput(input.email)
        const emailErr = validatePermanentEmail(normalized)
        if (emailErr) throw new DataError(emailErr)
        const existing = findByEmail(state, normalized)
        if (existing && existing.id !== user.id) {
          throw new DataError('Esse e-mail já está vinculado a outra conta.')
        }
        user.email = normalized
        if (isDesignatedAdminEmail(normalized)) user.isAdmin = true
      }

      user.name = cleanName
      user.birthDate = input.birthDate
      user.age = input.age
      user.profileCompleted = true
      if (input.password) {
        user.hasPassword = true
        user.passwordValue = input.password
      }

      if (useFirebase) {
        const { firebaseSyncUserCredentials, firebaseCreateEmailPassword } =
          await loadFirebaseModule()
        await firebaseSyncUserCredentials({
          displayName: cleanName,
          email: user.email || undefined,
          password: input.password,
        })
        if (user.email && input.password) {
          try {
            await firebaseCreateEmailPassword(user.email, input.password, cleanName)
          } catch {
            // conta já existente no Firebase
          }
        }
      }

      write(state)
      emitAuth(user)
    },

    async getProfile(userId: string): Promise<Profile> {
      const user = read().users[userId]
      return {
        isAdmin: Boolean(user?.isAdmin || isDesignatedAdminEmail(user?.email)),
        hasPassword: Boolean(user?.hasPassword),
        name: user?.name ?? null,
        birthDate: user?.birthDate ?? null,
        age: user?.age ?? null,
        profileCompleted: Boolean(user?.profileCompleted),
      }
    },

    async hasAnyAdmin() {
      return Object.values(read().users).some(
        (user) => user.isAdmin || isDesignatedAdminEmail(user.email),
      )
    },

    // ---- animes ----------------------------------------------------------
    async listAnimes() {
      return read().animes.map(toBase)
    },

    async getAnime(id) {
      const anime = read().animes.find((item) => item.id === id)
      return anime ? { ...anime } : null
    },

    async listStats() {
      const state = read()
      const stats: Record<string, AnimeStats> = {}
      for (const anime of state.animes) {
        const scores = Object.values(state.ratings[anime.id] ?? {})
        const count = scores.length
        const sum = scores.reduce((total, score) => total + score, 0)
        stats[anime.id] = {
          ratingCount: count,
          ratingAvg: count > 0 ? Math.round((sum / count) * 100) / 100 : null,
          requestCount: (state.requests[anime.id] ?? []).length,
          commentCount: (state.comments[anime.id] ?? []).length,
        }
      }
      return stats
    },

    async addAnime(input, ownerRating) {
      const state = read()
      if (state.animes.some((anime) => anime.malId === input.malId)) {
        throw new DataError('Esse anime já está na sua lista.')
      }
      const anime = toAnime(input, ownerRating)
      state.animes.unshift(anime)
      write(state)
      return { ...anime }
    },

    async deleteAnime(id) {
      const state = read()
      state.animes = state.animes.filter((anime) => anime.id !== id)
      delete state.ratings[id]
      delete state.requests[id]
      delete state.comments[id]
      write(state)
    },

    async setOwnerRating(id, score) {
      if (score !== null && (Number.isNaN(score) || score < 0 || score > 10)) {
        throw new DataError('A nota precisa estar entre 0 e 10.')
      }
      const state = read()
      requireAnime(state, id).ownerRating = score
      write(state)
    },

    // ---- notas da galera -------------------------------------------------
    async listMyRatings(userId) {
      const state = read()
      const mine: Record<string, number> = {}
      for (const [animeId, votes] of Object.entries(state.ratings)) {
        if (userId in votes) mine[animeId] = votes[userId]
      }
      return mine
    },

    async listAnimeRatings(animeId) {
      return Object.values(read().ratings[animeId] ?? {})
    },

    async setRating(userId, animeId, score) {
      assertScore(score)
      const state = read()
      requireAnime(state, animeId)
      state.ratings[animeId] = { ...(state.ratings[animeId] ?? {}), [userId]: score }
      write(state)
    },

    async removeRating(userId, animeId) {
      const state = read()
      const votes = state.ratings[animeId]
      if (votes && userId in votes) {
        delete votes[userId]
        write(state)
      }
    },

    // ---- pedidos de vídeo ------------------------------------------------
    async listMyRequests(userId) {
      const state = read()
      return Object.entries(state.requests)
        .filter(([, userIds]) => userIds.includes(userId))
        .map(([animeId]) => animeId)
    },

    async listMyRequestDetails(userId) {
      const state = read()
      const out: Record<string, VideoRequestInput> = {}
      for (const [animeId, byUser] of Object.entries(state.requestDetails)) {
        const entry = byUser[userId]
        if (entry) {
          out[animeId] = { videoType: entry.videoType, idea: entry.idea }
        }
      }
      return out
    },

    async listAnimeVideoRequests(animeId) {
      const state = read()
      const collect = (targetId: string): VideoRequestEntry[] => {
        const byUser = state.requestDetails[targetId] ?? {}
        const entries = Object.values(byUser)
        // garante compatibilidade com pedidos antigos sem detalhe
        for (const userId of state.requests[targetId] ?? []) {
          if (!byUser[userId]) {
            entries.push({
              id: `${targetId}:${userId}`,
              animeId: targetId,
              userId,
              authorName: state.users[userId]?.name || 'Otaku',
              videoType: 'analise',
              idea: '',
              createdAt: new Date(0).toISOString(),
            })
          }
        }
        return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      }

      if (animeId) return collect(animeId)
      return state.animes.flatMap((a) => collect(a.id))
    },

    async setRequest(userId, animeId, requested, detail) {
      const state = read()
      requireAnime(state, animeId)
      const current = state.requests[animeId] ?? []
      const has = current.includes(userId)

      if (requested) {
        if (!has) {
          state.requests[animeId] = [...current, userId]
        }
        const cleanIdea = (detail?.idea ?? '').trim().slice(0, 500)
        const videoType: VideoRequestKind = detail?.videoType ?? 'analise'
        const authorName =
          detail?.authorName?.trim() || state.users[userId]?.name || 'Otaku'
        const prev = state.requestDetails[animeId]?.[userId]
        state.requestDetails[animeId] = {
          ...(state.requestDetails[animeId] ?? {}),
          [userId]: {
            id: prev?.id ?? uid(),
            animeId,
            userId,
            authorName,
            videoType,
            idea: cleanIdea,
            createdAt: prev?.createdAt ?? new Date().toISOString(),
          },
        }
        write(state)
      } else {
        if (has) {
          state.requests[animeId] = current.filter((id) => id !== userId)
        }
        if (state.requestDetails[animeId]?.[userId]) {
          const next = { ...state.requestDetails[animeId] }
          delete next[userId]
          state.requestDetails[animeId] = next
        }
        write(state)
      }
    },

    // ---- financiamento / LivePix -----------------------------------------
    async getSupportSettings(): Promise<SiteSupportSettings> {
      return { ...read().supportSettings }
    },

    async updateSupportSettings(nextSettings: SiteSupportSettings): Promise<SiteSupportSettings> {
      const state = read()
      const cleanUrl = nextSettings.livepixUrl.trim()
      if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
        throw new DataError('Informe o link completo começando com https:// (ex.: https://livepix.gg/seunome).')
      }
      state.supportSettings = {
        livepixUrl: cleanUrl,
        supportMessage:
          nextSettings.supportMessage.trim().slice(0, 400) ||
          DEFAULT_SUPPORT_SETTINGS.supportMessage,
        monthlyGoalBrl:
          nextSettings.monthlyGoalBrl && nextSettings.monthlyGoalBrl > 0
            ? Math.round(nextSettings.monthlyGoalBrl)
            : null,
      }
      write(state)
      return { ...state.supportSettings }
    },

    // ---- comentários -----------------------------------------------------
    async listComments(animeId) {
      const list = read().comments[animeId] ?? []
      return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },

    async addComment(user, animeId, body) {
      const trimmed = body.trim()
      if (!trimmed) throw new DataError('Escreva um comentário antes de enviar.')
      if (trimmed.length > 1000) {
        throw new DataError('O comentário pode ter no máximo 1000 caracteres.')
      }
      const state = read()
      requireAnime(state, animeId)
      const comment: AnimeComment = {
        id: uid(),
        animeId,
        userId: user.id,
        authorName: user.name || 'Otaku',
        authorAvatar: user.avatarUrl,
        body: trimmed,
        createdAt: new Date().toISOString(),
      }
      state.comments[animeId] = [comment, ...(state.comments[animeId] ?? [])]
      write(state)
      return comment
    },

    async deleteComment(commentId, userId, isAdmin) {
      const state = read()
      for (const animeId of Object.keys(state.comments)) {
        const list = state.comments[animeId] ?? []
        const target = list.find((c) => c.id === commentId)
        if (!target) continue
        if (target.userId !== userId && !isAdmin) {
          throw new DataError('Você só pode apagar seus próprios comentários.')
        }
        state.comments[animeId] = list.filter((c) => c.id !== commentId)
        write(state)
        return
      }
    },

    // ---- lista pessoal compartilhável ("Animes que já vi") ---------------
    async getPublicProfile(userId): Promise<PublicUserProfile | null> {
      const user = read().users[userId]
      if (!user) return null
      return {
        id: user.id,
        name: user.name || 'Otaku',
        avatarUrl: user.avatarUrl,
        isAdmin: Boolean(user.isAdmin || isDesignatedAdminEmail(user.email)),
      }
    },

    async listWatchedAnimes(userId) {
      const list = read().watched[userId] ?? []
      return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },

    async upsertWatchedAnime(userId, input: WatchedAnimeInput) {
      if (input.score !== null) assertScore(input.score)
      const state = read()
      const current = state.watched[userId] ?? []
      const idx = current.findIndex((item) => item.malId === input.malId)
      const record: WatchedAnime = {
        id: idx >= 0 ? current[idx].id : uid(),
        userId,
        ...input,
        note: input.note?.trim() ? input.note.trim().slice(0, 280) : null,
        createdAt: idx >= 0 ? current[idx].createdAt : new Date().toISOString(),
      }
      if (idx >= 0) {
        current[idx] = record
        state.watched[userId] = [...current]
      } else {
        state.watched[userId] = [record, ...current]
      }
      write(state)
      return record
    },

    async removeWatchedAnime(userId, malId) {
      const state = read()
      const current = state.watched[userId] ?? []
      state.watched[userId] = current.filter((item) => item.malId !== malId)
      write(state)
    },

    // ---- extras ----------------------------------------------------------
    async seedDemo() {
      const state = read()
      let added = 0

      for (const seed of DEMO_SEEDS) {
        try {
          const items = await search(seed.query)
          const item = items[0]
          if (!item) continue
          if (state.animes.some((anime) => anime.malId === item.mal_id)) continue

          const anime = toAnime(jikanToAnimeInput(item), seed.ownerRating)
          state.animes.push(anime)
          state.ratings[anime.id] = {}
          seed.votes.forEach((score, index) => {
            state.ratings[anime.id][`demo-voter-${index + 1}`] = score
          })
          state.requests[anime.id] = Array.from(
            { length: seed.requests },
            (_, index) => `demo-voter-${index + 1}`,
          )
          added++
        } catch {
          // um exemplo que falhar não impede os outros
        }
      }

      if (added > 0) write(state)
      return added
    },
  }
}
