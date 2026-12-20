import type { MetadataRoute } from 'next';
import { brand } from '@/config/brand';
import { palette } from '@/config/theme';

/** Web app manifest, built from the brand config so a rename updates the installed app too. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: brand.gameName,
    short_name: brand.shortName,
    description: brand.description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: palette.bg,
    theme_color: palette.bg,
    categories: ['games', 'education'],
    icons: [
      { src: brand.assets.icon, sizes: 'any', type: 'image/svg+xml' },
      { src: brand.assets.icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: brand.assets.icon512, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: brand.assets.maskable512, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
