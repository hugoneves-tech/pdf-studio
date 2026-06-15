import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Caminhos relativos: funciona tanto em GitHub Pages (subpasta) como no
// Electron (file://). https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
})
