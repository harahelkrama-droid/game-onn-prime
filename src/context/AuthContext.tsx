import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  data as defaultData,
  isDesignatedAdminEmail,
  type AuthUser,
  type CompleteProfileInput,
  type DataClient,
  type OtpChannel,
  type OtpSendResult,
  type OtpVerifyResult,
  type SignUpResult,
} from '../data'

interface AuthContextValue {
  user: AuthUser | null
  isAdmin: boolean
  loading: boolean
  /** true quando o site está rodando sem Supabase (dados só no navegador) */
  isDemo: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, name: string) => Promise<SignUpResult>
  signInWithGoogle: () => Promise<void>
  sendOtpCode: (
    channel: OtpChannel,
    target: string,
    options?: { emailToBind?: string },
  ) => Promise<OtpSendResult>
  verifyOtpCode: (
    channel: OtpChannel,
    target: string,
    code: string,
    options?: { emailToBind?: string },
  ) => Promise<OtpVerifyResult>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  updatePassword: (password: string, options?: { email?: string }) => Promise<void>
  completeRegistrationProfile: (input: CompleteProfileInput) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

interface AuthProviderProps {
  children: ReactNode
  /** cliente de dados (injetável em testes) */
  client?: DataClient
}

export function AuthProvider({ children, client = defaultData }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const userSignatureRef = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    let requestId = 0

    const apply = async (nextUser: AuthUser | null) => {
      const id = ++requestId
      if (!active) return

      setUser(nextUser)
      userSignatureRef.current = nextUser
        ? `${nextUser.id}:${nextUser.email}:${nextUser.name}:${Boolean(nextUser.hasPassword)}:${Boolean(nextUser.profileCompleted)}`
        : null

      if (!nextUser) {
        setIsAdmin(false)
        setLoading(false)
        return
      }

      const designated = isDesignatedAdminEmail(nextUser.email)
      try {
        const profile = await client.getProfile(nextUser.id)
        if (active && id === requestId) {
          setIsAdmin(profile.isAdmin || designated)
        }
      } catch {
        if (active && id === requestId) setIsAdmin(designated)
      } finally {
        if (active && id === requestId) setLoading(false)
      }
    }

    void client
      .getSession()
      .then(apply)
      .catch(() => {
        if (active) setLoading(false)
      })

    const unsubscribe = client.onAuthChange((nextUser) => {
      const nextSig = nextUser
        ? `${nextUser.id}:${nextUser.email}:${nextUser.name}:${Boolean(nextUser.hasPassword)}:${Boolean(nextUser.profileCompleted)}`
        : null
      if (nextSig && nextSig === userSignatureRef.current) return
      void apply(nextUser)
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [client])

  const signIn = useCallback(
    async (email: string, password: string) => {
      await client.signIn(email, password)
    },
    [client],
  )

  const signUp = useCallback(
    async (email: string, password: string, name: string) => {
      return client.signUp(email, password, name)
    },
    [client],
  )

  const signInWithGoogle = useCallback(async () => {
    await client.signInWithGoogle()
  }, [client])

  const sendOtpCode = useCallback(
    async (channel: OtpChannel, target: string, options?: { emailToBind?: string }) => {
      return client.sendOtpCode(channel, target, options)
    },
    [client],
  )

  const verifyOtpCode = useCallback(
    async (
      channel: OtpChannel,
      target: string,
      code: string,
      options?: { emailToBind?: string },
    ) => {
      return client.verifyOtpCode(channel, target, code, options)
    },
    [client],
  )

  const signOut = useCallback(async () => {
    await client.signOut()
    setUser(null)
    setIsAdmin(false)
    userSignatureRef.current = null
  }, [client])

  const resetPassword = useCallback(
    async (email: string) => {
      await client.resetPassword(email)
    },
    [client],
  )

  const updatePassword = useCallback(
    async (password: string, options?: { email?: string }) => {
      await client.updatePassword(password, options)
    },
    [client],
  )

  const completeRegistrationProfile = useCallback(
    async (input: CompleteProfileInput) => {
      await client.completeRegistrationProfile(input)
    },
    [client],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAdmin,
      loading,
      isDemo: client.mode === 'demo',
      signIn,
      signUp,
      signInWithGoogle,
      sendOtpCode,
      verifyOtpCode,
      signOut,
      resetPassword,
      updatePassword,
      completeRegistrationProfile,
    }),
    [
      user,
      isAdmin,
      loading,
      client,
      signIn,
      signUp,
      signInWithGoogle,
      sendOtpCode,
      verifyOtpCode,
      signOut,
      resetPassword,
      updatePassword,
      completeRegistrationProfile,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth precisa estar dentro de AuthProvider.')
  return context
}
