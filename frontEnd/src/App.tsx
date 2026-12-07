import type { ReactNode } from 'react'
import { Outlet, Route, Routes } from 'react-router'
import './App.css'
import { sections } from './navigation.ts'
import SectionPage from './components/SectionPage.tsx'
import { GuestOnly, RequireRole } from './auth/guards.tsx'
import AdminDashboard from './components/AdminDashboard.tsx'
import ForgotPassword from './components/ForgotPassword.tsx'
import GoogleCallback from './components/GoogleCallback.tsx'
import Home from './components/Home.tsx'
import LearnerDashboard from './components/LearnerDashboard.tsx'
import Login from './components/Login.tsx'
import Nav from './components/Nav.tsx'
import ResetPassword from './components/ResetPassword.tsx'
import SecuritySettings from './components/SecuritySettings.tsx'
import Signup from './components/Signup.tsx'
import VerifyEmail from './components/VerifyEmail.tsx'

// Dashboard items (navigation.ts) that already have a page; the rest show the placeholder.
const builtPages: Record<string, ReactNode> = {
  security: <SecuritySettings />,
}

function App() {
  return (
    <>
      <Nav />
      <main>
        <Routes>
          {/* Everyone: shows a guest, learner or admin view */}
          <Route path="/" element={<Home />} />

          {/* Guests only */}
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="/signup" element={<GuestOnly><Signup /></GuestOnly>} />
          <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />

          {/* Logged-in users with the right role; the guard covers every page below it */}
          <Route path={sections.LEARNER.base} element={<RequireRole roles={['LEARNER']}><Outlet /></RequireRole>}>
            <Route index element={<LearnerDashboard />} />
            {sections.LEARNER.items.map((item) => (
              <Route key={item.path} path={item.path} element={builtPages[item.path] ?? <SectionPage item={item} />} />
            ))}
          </Route>
          <Route path={sections.ADMIN.base} element={<RequireRole roles={['ADMIN']}><Outlet /></RequireRole>}>
            <Route index element={<AdminDashboard />} />
            {sections.ADMIN.items.map((item) => (
              <Route key={item.path} path={item.path} element={builtPages[item.path] ?? <SectionPage item={item} />} />
            ))}
          </Route>

          {/* Link from the verification e-mail (backend lib/mailer.js) */}
          <Route path="/verify-email" element={<VerifyEmail />} />
          {/* Link from the password-reset e-mail; open to logged-in users too */}
          <Route path="/reset-password" element={<ResetPassword />} />
          {/* Where the backend sends the browser after Google sign-in */}
          <Route path="/auth/callback" element={<GoogleCallback />} />

          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  )
}

export default App
