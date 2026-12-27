import { existsSync, readFileSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const file = `${process.env.STACK_DATA ?? '/tmp/spa-stack'}/env`; const env = existsSync(file) ? Object.fromEntries(readFileSync(file, 'utf8').trim().split('\n').map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)] })) : {}
Object.assign(process.env, { TEST_DB: env.DATABASE_URL })
export default defineConfig({ testDir: 'tests/e2e', workers: 1, timeout: 60_000, expect: { timeout: 10_000 }, reporter: [['list']], use: { browserName: (process.env.BROWSER ?? 'chromium') as 'chromium' | 'firefox' | 'webkit', baseURL: 'http://127.0.0.1:3100', launchOptions: { executablePath: process.env.CHROME_PATH }, viewport: { width: 1440, height: 900 } },
  webServer: { command: 'npx next start -p 3100 -H 127.0.0.1', url: 'http://127.0.0.1:3100/login', reuseExistingServer: false, env: { SUPABASE_URL: env.SUPABASE_URL ?? '', SUPABASE_PUBLISHABLE_KEY: env.SUPABASE_PUBLISHABLE_KEY ?? '', INSECURE_COOKIES: 'local-test', ANTHROPIC_API_KEY: 'test-key-for-the-stand-in', ANTHROPIC_BASE_URL: 'http://127.0.0.1:3199', TUTOR_PER_MINUTE: '100' /* a stand-in for the Claude API, started by the tests */ } } })
