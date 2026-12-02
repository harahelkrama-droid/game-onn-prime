import type { ReactNode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { RequireAdmin } from './components/layout/RequireAdmin'
import { AnimesProvider } from './context/AnimesContext'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { data as defaultData, type DataClient } from './data'
import AdminPage from './pages/admin/AdminPage'
import AnimeDetailPage from './pages/AnimeDetailPage'
import AnimesPage from './pages/AnimesPage'
import AuthCallbackPage from './pages/AuthCallbackPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import RankingPage from './pages/RankingPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import SignupPage from './pages/SignupPage'
import WatchedListPage from './pages/WatchedListPage'

/** Rotas do site (separadas do roteador para facilitar os testes). */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="animes" element={<AnimesPage />} />
        <Route path="animes/:id" element={<AnimeDetailPage />} />
        <Route path="ranking" element={<RankingPage />} />
        <Route path="ja-vi" element={<WatchedListPage />} />
        <Route path="lista/:userId" element={<WatchedListPage />} />
        <Route
          path="admin"
          element={
            <RequireAdmin>
              <AdminPage />
            </RequireAdmin>
          }
        />
        <Route path="entrar" element={<LoginPage />} />
        <Route path="cadastro" element={<SignupPage />} />
        <Route path="redefinir-senha" element={<ResetPasswordPage />} />
        <Route path="auth/callback" element={<AuthCallbackPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

interface AppProvidersProps {
  children: ReactNode
  /** cliente de dados (injetável em testes) */
  client?: DataClient
}

export function AppProviders({ children, client = defaultData }: AppProvidersProps) {
  return (
    <ToastProvider>
      <AuthProvider client={client}>
        <AnimesProvider client={client}>{children}</AnimesProvider>
      </AuthProvider>
    </ToastProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </BrowserRouter>
  )
}
