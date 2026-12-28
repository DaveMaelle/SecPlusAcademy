import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return { name: 'Security+ Academy', short_name: 'Sec+ Academy', description: 'A private study platform for CompTIA Security+ SY0-701.', start_url: '/', scope: '/', display: 'standalone', background_color: '#eff0f6', theme_color: '#17123f',
    icons: [{ src: '/icons/192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/512.png', sizes: '512x512', type: 'image/png' }, { src: '/icons/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    shortcuts: [{ name: 'Practice questions', url: '/practice' }, { name: 'Flashcards', url: '/flashcards' }, { name: 'Offline study', url: '/offline' }] }
}
