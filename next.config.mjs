/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // No ESLint setup in this project; don't let style warnings stop a deploy
  eslint: { ignoreDuringBuilds: true },
};
export default nextConfig;
