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
import { getActiveFirebaseConfig } from './firebaseConfig'
import { DataError, normalizeEmailInput, normalizePhoneInput } from './types'

export { getActiveFirebaseConfig } from './firebaseConfig'

const EMAIL_FOR_LINK_KEY = 'diario-animes:firebase-email-link'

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

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new DataError(message))
    }, ms)
    promise.then(
      (val) => {
        clearTimeout(timer)
        resolve(val)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      },
    )
  })
}

function ensureRecaptchaContainer(visible = false): string {
  const id = 'firebase-recaptcha-invisible'
  if (typeof document !== 'undefined') {
    let el = document.getElementById(id)
    if (!el) {
      el = document.createElement('div')
      el.id = id
      document.body.appendChild(el)
    }
    el.style.position = visible ? 'fixed' : 'fixed'
    el.style.bottom = '16px'
    el.style.right = '16px'
    el.style.zIndex = '9999'
    el.style.opacity = visible ? '1' : '0.01'
    el.style.pointerEvents = visible ? 'auto' : 'none'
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
  const containerId = ensureRecaptchaContainer(false)

  try {
    recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
      size: 'invisible',
    })
    pendingSmsConfirmation = await withTimeout(
      signInWithPhoneNumber(auth, phone, recaptchaVerifier),
      15000,
      'O Firebase demorou para responder! Confira no Console do Firebase se: (1) "Telefone" está ativado em Authentication → Sign-in method; (2) "harahelkrama-droid.github.io" está em Authentication → Settings → Domínios autorizados; e (3) seu número está em "Números de telefone para teste" (ou plano Blaze ativo).',
    )
    pendingSmsTarget = phone
    return { target: phone }
  } catch (error) {
    clearRecaptcha()
    if (error instanceof DataError) throw error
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
