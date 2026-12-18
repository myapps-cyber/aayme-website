import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return { name: 'AAYME', short_name: 'AAYME', start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#131921', icons: [{ src: '/logo.png', sizes: '1024x1024', type: 'image/png' }] };
}
