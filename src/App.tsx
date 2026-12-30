import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { BagProvider } from './lib/bag'
import { SessionProvider } from './lib/session'
import { ToastProvider } from './lib/toast'
import { Home } from './pages/Home'

const Matches = lazy(() => import('./pages/Matches'))
const MatchPage = lazy(() => import('./pages/MatchPage'))
const Squad = lazy(() => import('./pages/Squad'))
const PlayerPage = lazy(() => import('./pages/PlayerPage'))
const History = lazy(() => import('./pages/History'))
const Tickets = lazy(() => import('./pages/Tickets'))
const TicketPage = lazy(() => import('./pages/TicketPage'))
const Shop = lazy(() => import('./pages/Shop'))
const News = lazy(() => import('./pages/News'))
const Quiz = lazy(() => import('./pages/Quiz'))
const Checkout = lazy(() => import('./pages/Checkout'))
const Account = lazy(() => import('./pages/Account'))
const Admin = lazy(() => import('./pages/Admin'))
const Login = lazy(() => import('./pages/auth/Login'))
const Signup = lazy(() => import('./pages/auth/Signup'))
const Forgot = lazy(() => import('./pages/auth/Forgot'))
const Reset = lazy(() => import('./pages/auth/Reset'))
const NotFound = lazy(() => import('./pages/NotFound'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export function App() {
  const { pathname } = useLocation()
  return (
    <ToastProvider>
      <SessionProvider>
        <BagProvider>
          <ScrollToTop />
          <a className="skip-link" href="#main">Skip to content</a>
          <Header />
          <main id="main" tabIndex={-1}>
            <ErrorBoundary key={pathname}>
              <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
                <Routes>
                  <Route index element={<Home />} />
                  <Route path="matches" element={<Matches />} />
                  <Route path="matches/:id" element={<MatchPage />} />
                  <Route path="squad" element={<Squad />} />
                  <Route path="squad/:slug" element={<PlayerPage />} />
                  <Route path="history" element={<History />} />
                  <Route path="tickets" element={<Tickets />} />
                  <Route path="tickets/:id" element={<TicketPage />} />
                  <Route path="shop" element={<Shop />} />
                  <Route path="news" element={<News />} />
                  <Route path="quiz" element={<Quiz />} />
                  <Route path="checkout" element={<Checkout />} />
                  <Route path="account" element={<Account />} />
                  <Route path="admin" element={<Admin />} />
                  <Route path="login" element={<Login />} />
                  <Route path="signup" element={<Signup />} />
                  <Route path="forgot" element={<Forgot />} />
                  <Route path="reset" element={<Reset />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </main>
          <Footer />
        </BagProvider>
      </SessionProvider>
    </ToastProvider>
  )
}
