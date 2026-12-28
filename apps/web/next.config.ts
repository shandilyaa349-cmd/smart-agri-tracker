import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      { source: '/privacy.html', destination: '/policy/privacy.html', permanent: false },
      { source: '/terms.html', destination: '/policy/terms.html', permanent: false },
      { source: '/support.html', destination: '/policy/support.html', permanent: false },
      { source: '/delete-account.html', destination: '/policy/delete-account.html', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
