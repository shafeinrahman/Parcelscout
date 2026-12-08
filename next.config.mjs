/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.VERCEL ? undefined : "standalone",
  experimental: {
    instrumentationHook: true,
  },
};

export default nextConfig;
