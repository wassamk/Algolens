import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  server: {
    // The backend's CORS policy only allows this origin (CORS_ORIGIN in backEnd/.env).
    // strictPort makes Vite fail loudly instead of silently moving to 5174, where every
    // API call would be blocked by CORS.
    port: 5173,
    strictPort: true,
  },
})
