import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateEmail,
  updatePassword as firebaseUpdatePassword,
  updateProfile,
  type Auth,
  type ConfirmationResult,
  type User as FirebaseUser,
} from 'firebase/auth'
import { DataError, normalizeEmailInput, normalizePhoneInput } from './types'

/**
 * Integração oficial com Firebase Authentication (Google).
 *
 * Por que Firebase para SMS + Login?
 * - Envia SMS REAL de 6 dígitos direto pelo Google (com reCAPTCHA invisível automático),
 *   sem precisar criar conta em Twilio nem comprar número!
 * - Pode ser configurado por variáveis VITE_FIREBASE_* no .env OU colando o bloco
 *   firebaseConfig direto pelo modal de configuração do site (salvo no navegador).
 */

export interface FirebaseWebConfig {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket?: string
  messagingSenderId?: string
  appId: string
}

const RUNTIME_FIREBASE_KEY = 'diario-animes:firebase-config:v1'
const EMAIL_FOR_LINK_KEY = 'diario-animes:firebase-email-link'

function readEnvFirebaseConfig(): FirebaseWebConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim() ?? ''
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? ''
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() ?? ''
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim() ?? ''
  if (!apiKey || !authDomain || !projectId || !appId) return null
  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
    appId,
  }
}

export function readRuntimeFirebaseConfig(): FirebaseWebConfig | null {
  try {
    if (typeof localStorage === 'undefined') return null
    const raw = localStorage.getItem(RUNTIME_FIREBASE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<FirebaseWebConfig>
    if (!parsed.apiKey || !parsed.authDomain || !parsed.projectId || !parsed.appId) return null
    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: parsed.authDomain.trim(),
      projectId: parsed.projectId.trim(),
      storageBucket: parsed.storageBucket?.trim(),
      messagingSenderId: parsed.messagingSenderId?.trim(),
      appId: parsed.appId.trim(),
    }
  } catch {
    return null
  }
}

/**
 * Aceita tanto JSON puro quanto o trecho copiado direto da tela do Firebase
 * (`const firebaseConfig = { apiKey: "...", authDomain: "...", ... };`).
 */
export function parseFirebaseSnippet(rawText: string): FirebaseWebConfig {
  const extract = (field: string): string => {
    const match = rawText.match(new RegExp(`${field}\\s*:\\s*["']([^"']+)["']`))
    return match ? match[1].trim() : ''
  }

  let candidate: Partial<FirebaseWebConfig> = {}
  try {
    candidate = JSON.parse(rawText) as Partial<FirebaseWebConfig>
  } catch {
    candidate = {
      apiKey: extract('apiKey'),
      authDomain: extract('authDomain'),
      projectId: extract('projectId'),
      storageBucket: extract('storageBucket') || undefined,
      messagingSenderId: extract('messagingSenderId') || undefined,
      appId: extract('appId'),
    }
  }

  if (!candidate.apiKey || !candidate.authDomain || !candidate.projectId || !candidate.appId) {
    throw new DataError(
      'Cole o bloco completo do firebaseConfig (precisa conter apiKey, authDomain, projectId e appId).',
    )
  }

  return {
    apiKey: candidate.apiKey.trim(),
    authDomain: candidate.authDomain.trim(),
    projectId: candidate.projectId.trim(),
    storageBucket: candidate.storageBucket?.trim(),
    messagingSenderId: candidate.messagingSenderId?.trim(),
    appId: candidate.appId.trim(),
  }
}

export function saveRuntimeFirebaseConfig(config: FirebaseWebConfig): void {
  localStorage.setItem(RUNTIME_FIREBASE_KEY, JSON.stringify(config))
}

export function clearRuntimeFirebaseConfig(): void {
  localStorage.removeItem(RUNTIME_FIREBASE_KEY)
}

export function getActiveFirebaseConfig(): FirebaseWebConfig | null {
  return readEnvFirebaseConfig() ?? readRuntimeFirebaseConfig()
}

export const isFirebaseConfigured: boolean = getActiveFirebaseConfig() !== null

let cachedAuth: Auth | null = null
let recaptchaVerifier: RecaptchaVerifier | null = null
let pendingSmsConfirmation: ConfirmationResult | null = null
let pendingSmsTarget = ''

export function getFirebaseAuthInstance(): Auth | null {
  if (cachedAuth) return cachedAuth
  const config = getActiveFirebaseConfig()
  if (!config) return null

  try {
    const existing = getApps()[0]
    const app: FirebaseApp = existing ?? initializeApp(config)
    const auth = getAuth(app)
    auth.languageCode = 'pt-BR'
    cachedAuth = auth
    return auth
  } catch {
    return null
  }
}

function ensureRecaptchaContainer(): string {
  const id = 'firebase-recaptcha-invisible'
  if (typeof document !== 'undefined' && !document.getElementById(id)) {
    const el = document.createElement('div')
    el.id = id
    el.style.display = 'none'
    document.body.appendChild(el)
  }
  return id
}

function clearRecaptcha(): void {
  if (recaptchaVerifier) {
    try {
      recaptchaVerifier.clear()
    } catch {
      // ignora limpeza duplicada
    }
    recaptchaVerifier = null
  }
  if (typeof document !== 'undefined') {
    const existing = document.getElementById('firebase-recaptcha-invisible')
    existing?.remove()
  }
}

function translateFirebaseError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : ''
  const message = error instanceof Error ? error.message : String(error)

  switch (code) {
    case 'auth/invalid-phone-number':
      return 'Número de celular inválido. Digite DDD + número (ex.: 41 99999-9999).'
    case 'auth/invalid-verification-code':
      return 'Código SMS de 6 dígitos incorreto. Confira o SMS e tente novamente.'
    case 'auth/code-expired':
      return 'Esse código SMS expirou. Clique em Reenviar código para receber um novo.'
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas neste número/dispositivo. Aguarde alguns minutos e tente novamente.'
    case 'auth/quota-exceeded':
      return 'A cota diária gratuita de SMS do Firebase foi atingida hoje. Tente por E-mail ou aguarde a renovação.'
    case 'auth/captcha-check-failed':
    case 'auth/unauthorized-domain':
      return `Domínio ainda não autorizado no Firebase. No Console do Firebase, vá em Authentication → Settings → Authorized domains e adicione "${typeof window !== 'undefined' ? window.location.hostname : 'harahelkrama-droid.github.io'}".`
    case 'auth/operation-not-allowed':
      return 'Método ainda não ativado no Firebase! No Console do Firebase, vá em Authentication → Sign-in method, clique em "Telefone (Phone)" (e "E-mail/senha") e ative a chave.'
    case 'auth/billing-not-enabled':
      return 'Para enviar para celulares reais fora da lista de teste no Firebase, adicione seu número em Authentication → Sign-in method → Telefone → "Números de telefone para teste" (100% grátis) ou ative a franquia gratuita de SMS no plano Blaze (até 10 SMS/dia grátis).'
    case 'auth/email-already-in-use':
      return 'Esse e-mail já está cadastrado. Vá para Entrar.'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos.'
    case 'auth/popup-closed-by-user':
      return 'A janela de login com Google foi fechada antes de concluir.'
    default:
      return `Erro no Firebase Auth (${code || message}).`
  }
}

/** Dispara um SMS REAL de 6 dígitos para o celular via Firebase Phone Auth! */
export async function sendFirebaseRealSms(rawPhone: string): Promise<{ target: string }> {
  const auth = getFirebaseAuthInstance()
  if (!auth) {
    throw new DataError('Firebase Authentication ainda não foi configurado.')
  }

  const phone = normalizePhoneInput(rawPhone)
  if (phone.replace(/\D/g, '').length < 10) {
    throw new DataError('Digite um celular válido com DDD (ex.: 41 99999-9999).')
  }

  clearRecaptcha()
  const containerId = ensureRecaptchaContainer()

  try {
    recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
      size: 'invisible',
    })
    pendingSmsConfirmation = await signInWithPhoneNumber(auth, phone, recaptchaVerifier)
    pendingSmsTarget = phone
    return { target: phone }
  } catch (error) {
    clearRecaptcha()
    throw new DataError(translateFirebaseError(error))
  }
}

/** Confirma o código SMS REAL de 6 dígitos recebido no celular! */
export async function verifyFirebaseRealSms(
  rawPhone: string,
  rawCode: string,
): Promise<FirebaseUser> {
  const code = rawCode.replace(/\D/g, '')
  if (code.length !== 6) {
    throw new DataError('Digite os 6 dígitos do código recebido por SMS.')
  }

  const target = normalizePhoneInput(rawPhone)
  if (!pendingSmsConfirmation || (pendingSmsTarget && pendingSmsTarget !== target)) {
    throw new DataError('Sessão de SMS expirada. Clique em Reenviar código para pedir um novo SMS.')
  }

  try {
    const credential = await pendingSmsConfirmation.confirm(code)
    pendingSmsConfirmation = null
    clearRecaptcha()
    return credential.user
  } catch (error) {
    throw new DataError(translateFirebaseError(error))
  }
}

/** Envia link de confirmação oficial pelo Firebase para o e-mail (opcional quando não usa Supabase). */
export async function sendFirebaseEmailVerificationLink(rawEmail: string): Promise<void> {
  const auth = getFirebaseAuthInstance()
  if (!auth) throw new DataError('Firebase Authentication não configurado.')
  const email = normalizeEmailInput(rawEmail)
  try {
    await sendSignInLinkToEmail(auth, email, {
      url: typeof window !== 'undefined' ? window.location.href : 'http://localhost:5173',
      handleCodeInApp: true,
    })
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(EMAIL_FOR_LINK_KEY, email)
    }
  } catch (error) {
    throw new DataError(translateFirebaseError(error))
  }
}

export async function firebaseSignInGoogle(): Promise<FirebaseUser> {
  const auth = getFirebaseAuthInstance()
  if (!auth) throw new DataError('Firebase Authentication não configurado.')
  try {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    const result = await signInWithPopup(auth, provider)
    return result.user
  } catch (error) {
    throw new DataError(translateFirebaseError(error))
  }
}

export async function firebaseSignInEmailPassword(
  email: string,
  password: string,
): Promise<FirebaseUser> {
  const auth = getFirebaseAuthInstance()
  if (!auth) throw new DataError('Firebase Authentication não configurado.')
  try {
    const cred = await signInWithEmailAndPassword(auth, normalizeEmailInput(email), password)
    return cred.user
  } catch (error) {
    throw new DataError(translateFirebaseError(error))
  }
}

export async function firebaseCreateEmailPassword(
  email: string,
  password: string,
  displayName?: string,
): Promise<FirebaseUser> {
  const auth = getFirebaseAuthInstance()
  if (!auth) throw new DataError('Firebase Authentication não configurado.')
  try {
    const cred = await createUserWithEmailAndPassword(auth, normalizeEmailInput(email), password)
    if (displayName) {
      await updateProfile(cred.user, { displayName })
    }
    return cred.user
  } catch (error) {
    throw new DataError(translateFirebaseError(error))
  }
}

export async function firebaseSyncUserCredentials(options: {
  displayName?: string
  email?: string
  password?: string
}): Promise<void> {
  const auth = getFirebaseAuthInstance()
  const current = auth?.currentUser
  if (!current) return

  try {
    if (options.displayName) {
      await updateProfile(current, { displayName: options.displayName })
    }
    if (options.email && normalizeEmailInput(options.email) !== (current.email ?? '')) {
      try {
        await updateEmail(current, normalizeEmailInput(options.email))
      } catch {
        // se o Firebase pedir reautenticação para e-mail secundário, também criamos credencial email/senha caso senha tenha sido passada
      }
    }
    if (options.password) {
      await firebaseUpdatePassword(current, options.password)
    }
  } catch {
    // sincronização complementar não bloqueia o perfil principal
  }
}

export async function firebaseSendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuthInstance()
  if (!auth) throw new DataError('Firebase Authentication não configurado.')
  try {
    await sendPasswordResetEmail(auth, normalizeEmailInput(email))
  } catch (error) {
    throw new DataError(translateFirebaseError(error))
  }
}

export async function firebaseLogout(): Promise<void> {
  const auth = getFirebaseAuthInstance()
  if (!auth) return
  try {
    await firebaseSignOut(auth)
  } catch {
    // ignora
  }
}

export function subscribeFirebaseAuth(cb: (user: FirebaseUser | null) => void): () => void {
  const auth = getFirebaseAuthInstance()
  if (!auth) return () => {}
  return onAuthStateChanged(auth, cb)
}
