import { DataError } from './types'

export interface FirebaseWebConfig {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket?: string
  messagingSenderId?: string
  appId: string
}

export interface FirebaseDiagnostic {
  ok: boolean
  summary: string
  details: string[]
}

export const RUNTIME_FIREBASE_KEY = 'diario-animes:firebase-config:v1'

export function readEnvFirebaseConfig(): FirebaseWebConfig | null {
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

export async function validateFirebaseSetup(
  config: FirebaseWebConfig,
): Promise<FirebaseDiagnostic> {
  const details: string[] = []
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 6000)

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(config.apiKey)}`,
      { signal: ctrl.signal },
    )
    clearTimeout(timer)
    const body = (await res.json().catch(() => ({}))) as {
      projectId?: string
      authorizedDomains?: string[]
      error?: { message?: string }
    }

    if (!res.ok) {
      const msg = body.error?.message || `HTTP ${res.status}`
      if (/API_KEY_INVALID/i.test(msg)) {
        return {
          ok: false,
          summary: 'A apiKey do Firebase está incorreta.',
          details: [
            'Copie novamente o bloco firebaseConfig em Configurações do projeto (engrenagem) → Seus apps (Web </>).',
          ],
        }
      }
      if (/CONFIGURATION_NOT_FOUND|PROJECT_NOT_FOUND/i.test(msg)) {
        return {
          ok: false,
          summary: 'Você ainda não clicou em "Vamos começar" em Authentication no Firebase!',
          details: [
            'Abra console.firebase.google.com → menu lateral "Criação (Build)" → "Authentication" → clique em "Vamos começar (Get started)" e ative "Telefone" e "E-mail/senha".',
          ],
        }
      }
      return {
        ok: false,
        summary: `O Firebase recusou a chave (${msg}).`,
        details: ['Verifique se o projeto e o Authentication estão ativos no Console do Firebase.'],
      }
    }

    if (body.projectId && body.projectId !== config.projectId) {
      details.push(
        `Atenção: a apiKey pertence ao projeto "${body.projectId}", mas você digitou projectId "${config.projectId}".`,
      )
    } else {
      details.push(`Projeto conectado com sucesso: ${body.projectId ?? config.projectId}`)
    }

    const host =
      typeof window !== 'undefined' ? window.location.hostname : 'harahelkrama-droid.github.io'
    if (Array.isArray(body.authorizedDomains)) {
      if (body.authorizedDomains.includes(host)) {
        details.push(`Domínio atual (${host}) já está autorizado no Firebase!`)
      } else {
        return {
          ok: false,
          summary: `Falta autorizar o domínio "${host}" no Firebase!`,
          details: [
            ...details,
            `No Firebase Console, vá em Authentication → Settings → Domínios autorizados → Adicionar domínio → digite: ${host}`,
          ],
        }
      }
    }

    return {
      ok: true,
      summary: 'Firebase validado e pronto para enviar SMS!',
      details,
    }
  } catch {
    clearTimeout(timer)
    return {
      ok: true,
      summary: 'Configuração salva com sucesso!',
      details: ['Certifique-se de ter ativado "Telefone" em Authentication → Sign-in method.'],
    }
  }
}
