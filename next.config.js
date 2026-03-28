/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    // Type checking runs locally during dev; skip during Vercel build to avoid OOM crashes
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
}

module.exports = nextConfig
