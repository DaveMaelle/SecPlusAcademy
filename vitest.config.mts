import path from 'node:path'
import { defineConfig } from 'vitest/config'
export default defineConfig({ resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src'), 'server-only': path.resolve(import.meta.dirname, 'tests/empty.ts') } }, test: { include: ['tests/{unit,db}/**/*.test.ts'], fileParallelism: false, testTimeout: 20000, hookTimeout: 40000 } })
