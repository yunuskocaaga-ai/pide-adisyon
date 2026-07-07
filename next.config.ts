import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Static export for Cloudflare Pages: the POS UI ships as static HTML/JS,
  // and /api/* is served separately by the Cloudflare Pages Functions in
  // functions/api (not by Next.js — those aren't compatible with `output:
  // export`, since they need cookies/D1 at request time).
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
