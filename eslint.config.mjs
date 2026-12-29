import { defineConfig, globalIgnores } from 'eslint/config'
import nextTs from 'eslint-config-next/typescript'
import nextVitals from 'eslint-config-next/core-web-vitals'

// src/ui holds copies from the BPS design system; fix them there.
export default defineConfig([...nextVitals, ...nextTs, globalIgnores(['.next/**', 'dist/**', 'src/generated/**', 'src/ui/**', 'next-env.d.ts'])])
