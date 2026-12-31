/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['10.33.242.104'],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '17mb',
    },
  },
  outputFileTracingIncludes: {
    '/*': ['./certs/**'],
  },
}

export default nextConfig
