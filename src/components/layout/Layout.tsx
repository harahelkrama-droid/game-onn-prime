import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { DemoBanner } from './DemoBanner'
import { Footer } from './Footer'
import { Header } from './Header'
import { MobileNav } from './MobileNav'

function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="app-backdrop" aria-hidden="true" />
      <ScrollToTop />
      <DemoBanner />
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-28 sm:px-6 md:pb-16 lg:px-8">
        <Outlet />
      </main>
      <Footer />
      <MobileNav />
    </div>
  )
}
