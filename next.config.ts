import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cards use direct CDN URLs. Don't expose an unused remote image proxy.
  images: { unoptimized: true },
  serverExternalPackages: ['@sparticuz/chromium', 'playwright-core'],
  outputFileTracingIncludes: {
    '/api/cards': ['./node_modules/@sparticuz/chromium/bin/**'],
    '/api/cards/refresh': ['./node_modules/@sparticuz/chromium/bin/**'],
    '/api/scrape': ['./node_modules/@sparticuz/chromium/bin/**'],
  },
  // Production optimizations
  compress: true,
  poweredByHeader: false,
  generateEtags: false,
  // Redirects
  async redirects() {
    return [
      {
        source: '/work/',
        destination: '/work',
        permanent: true,
      },
    ];
  },
  // Security headers
  async headers() {
    const isDev = process.env.NODE_ENV === 'development';

    // Next.js requires 'unsafe-inline' for inline scripts in production
    // In development, also needs 'unsafe-eval' for HMR and webpack
    const scriptSrc = isDev
      ? "'self' 'unsafe-eval' 'unsafe-inline'"
      : "'self' 'unsafe-inline'";

    const connectSrc = isDev
      ? "'self' ws: wss:"  // Allow WebSocket connections for HMR
      : "'self'";

    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'X-XSS-Protection',
            value: '0',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          {
            key: 'Content-Security-Policy',
            value: `default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://product-images.tcgplayer.com https://tcgplayer-cdn.tcgplayer.com https://storage.googleapis.com/images.pricecharting.com/; connect-src ${connectSrc}; font-src 'self'; object-src 'none'; media-src 'self'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self';`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
