import { useEffect, useState } from 'react'
import './App.css'
import { api, ApiError } from './lib/api'
import Login from './components/login';

type Check = { label: string; state: 'pending' | 'ok' | 'fail'; detail: string }

// Temporary backend connection check: replace with the real app once pages exist.
function App() {
  <>
    <Login />
  </>
}

export default App
