/**
 * GitHub Pages has no rewrite rules, so every public route gets its own copy of
 * index.html and answers with a real 200. 404.html catches everything else.
 */
import { copyFile, mkdir } from 'node:fs/promises'

const routes = [
  'matches', 'squad', 'history', 'tickets', 'shop', 'news', 'quiz',
  'checkout', 'account', 'login', 'signup', 'forgot', 'reset', 'admin',
]
for (const route of routes) {
  await mkdir(`dist/${route}`, { recursive: true })
  await copyFile('dist/index.html', `dist/${route}/index.html`)
}
await copyFile('dist/index.html', 'dist/404.html')
console.log(`Prerendered ${routes.length} routes and 404.html`)
