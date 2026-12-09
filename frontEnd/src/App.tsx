import { Toaster } from 'react-hot-toast'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { RequireAuth } from './components/auth/RequireAuth'
import { SiteLayout } from './components/layout/SiteLayout'
import { AlgorithmPage } from './pages/AlgorithmPage'
import { AuthCallbackPage } from './pages/AuthCallbackPage'
import { AuthPage } from './pages/AuthPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { SecuritySettingsPage } from './pages/SecuritySettingsPage'
import { VerifyEmailPage } from './pages/VerifyEmailPage'

/*
 * Access: every route is public unless wrapped in <RequireAuth>, which sends guests to
 * /login?next=…. Algorithm pages are public routes, but AlgorithmPage itself only shows
 * an algorithm to a guest when it is open to guests (CAT-9, BR-2); the rest need an account.
 */
const router = createBrowserRouter([
  // Auth pages stand alone: just the card, no site header or footer.
  { path: '/login', element: <AuthPage key="login" mode="login" /> },
  { path: '/signup', element: <AuthPage key="signup" mode="signup" /> },
  { path: '/auth/callback', element: <AuthCallbackPage /> },
  // Targets of the links in the verification and reset e-mails (backEnd/lib/mailer.js).
  { path: '/verify-email', element: <VerifyEmailPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    element: <SiteLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/algorithms/:slug', element: <AlgorithmPage /> },
      {
        path: '/settings/security',
        element: (
          <RequireAuth>
            <SecuritySettingsPage />
          </RequireAuth>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

function App() {
  return (
    <>
      <RouterProvider router={router} />
      {/* Toasts follow the daisyUI theme through its CSS variables, so they work in light and dark. */}
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 4000,
          style: {
            background: 'var(--color-base-100)',
            color: 'var(--color-base-content)',
            border: '1px solid var(--color-hairline)',
            borderRadius: 'var(--radius-field)',
            boxShadow: 'var(--shadow-overlay)',
            fontSize: 'var(--text-small)',
          },
          error: { iconTheme: { primary: 'var(--color-error)', secondary: 'var(--color-error-content)' } },
        }}
      />
    </>
  )
}

export default App
