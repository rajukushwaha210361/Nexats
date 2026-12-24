import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  devtools: false,
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true, // cloudflared / ngrok / VS Code tunnel ke liye
    proxy: {
      '/api': {
        target: 'http://localhost:5000', // Agar backend kisi aur port par hai toh yahan badal dein
        changeOrigin: true,
      },
    },
  },
})