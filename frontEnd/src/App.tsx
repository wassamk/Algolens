import { Outlet, Route, Routes } from 'react-router'
import './App.css'
import { sections } from './navigation.ts'
import SectionPage from './components/SectionPage.tsx'
import { GuestOnly, RequireRole } from './auth/guards.tsx'
import AdminDashboard from './components/AdminDashboard.tsx'
import Home from './components/Home.tsx'
import LearnerDashboard from './components/LearnerDashboard.tsx'
import Login from './components/Login.tsx'
import Nav from './components/Nav.tsx'
import Signup from './components/Signup.tsx'
import VerifyEmail from './components/VerifyEmail.tsx'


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

          {/* Logged-in users with the right role; the guard covers every page below it */}
          <Route path={sections.LEARNER.base} element={<RequireRole roles={['LEARNER']}><Outlet /></RequireRole>}>
            <Route index element={<LearnerDashboard />} />
            {sections.LEARNER.items.map((item) => (
              <Route key={item.path} path={item.path} element={<SectionPage item={item} />} />
            ))}
          </Route>
          <Route path={sections.ADMIN.base} element={<RequireRole roles={['ADMIN']}><Outlet /></RequireRole>}>
            <Route index element={<AdminDashboard />} />
            {sections.ADMIN.items.map((item) => (
              <Route key={item.path} path={item.path} element={<SectionPage item={item} />} />
            ))}
          </Route>

          {/* Link from the verification e-mail (backend lib/mailer.js) */}
          <Route path="/verify-email" element={<VerifyEmail />} />

          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  )
}

export default App
