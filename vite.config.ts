import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === 'github-pages' ? '/main/' : mode === 'release' ? './' : '/',
  plugins: [react()],
  build:{cssTarget:['chrome90', 'safari14']},
}))
