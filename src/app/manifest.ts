import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Jaidee · 情绪陪伴塔罗',
    short_name: 'Jaidee',
    description: 'พื้นที่ปลอดภัยสำหรับไพ่ทาโรต์และใจของเธอ · 一个会温柔回应你的情绪陪伴塔罗',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B0914',
    theme_color: '#141020',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
