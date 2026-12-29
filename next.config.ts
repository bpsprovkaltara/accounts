import path from 'node:path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  agentRules: false,
  poweredByHeader: false,
  outputFileTracingRoot: path.resolve(__dirname),
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        // shortcut: no script-src, Next's inline scripts would need a nonce. Add one when pages show outside content.
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'none'; object-src 'none'" },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        // Addresses here carry login data. Not "no-referrer": that also empties the Origin header the server checks.
        { key: 'Referrer-Policy', value: 'same-origin' },
      ],
    },
  ],
}

export default nextConfig
