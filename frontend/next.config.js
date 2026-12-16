/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['192.168.1.244', '192.168.*.*'],
  images: {
    formats: ['image/avif', 'image/webp'],
  },
};

export default nextConfig;