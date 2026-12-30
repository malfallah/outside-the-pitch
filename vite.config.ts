import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const local = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  // Project pages live under /<repo>/. Override with BASE_PATH=/ for a custom domain.
  base: process.env.BASE_PATH ?? '/Fan-s-Football-Club-Website/',
  plugins: [react()],
  resolve: { alias: { '@': local('./src'), '@data': local('./data') } },
  server: { proxy: { '/api': 'http://localhost:8000' } },
  build: { chunkSizeWarningLimit: 700 },
  test: { environment: 'node' },
})
