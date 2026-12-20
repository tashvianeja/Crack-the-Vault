import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { brand } from '@/config/brand';
import { palette, themeCss } from '@/config/theme';
import { STORAGE_KEYS } from '@/client/save/store';
import './globals.css';

const ui = localFont({
  src: [
    { path: './fonts/chakra-petch-400-latin.woff2', weight: '400', style: 'normal' },
    { path: './fonts/chakra-petch-500-latin.woff2', weight: '500', style: 'normal' },
    { path: './fonts/chakra-petch-600-latin.woff2', weight: '600', style: 'normal' },
    { path: './fonts/chakra-petch-700-latin.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-ui',
  display: 'swap',
  fallback: ['system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
});

const mono = localFont({
  src: [{ path: './fonts/jetbrains-mono-latin.woff2', weight: '100 800', style: 'normal' }],
  variable: '--font-mono',
  display: 'swap',
  fallback: ['ui-monospace', 'Consolas', 'Menlo', 'monospace'],
});

/** Absolute base for social images: the configured live URL, else Vercel's production domain, else local. */
function siteUrl(): URL {
  if (brand.liveUrl) return new URL(brand.liveUrl);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return new URL(`https://${vercel}`);
  return new URL(`http://localhost:${process.env.PORT ?? 3000}`);
}

export const metadata: Metadata = {
  title: { default: brand.gameName, template: `%s / ${brand.gameName}` },
  description: brand.description,
  applicationName: brand.gameName,
  appleWebApp: { capable: true, title: brand.shortName, statusBarStyle: 'black-translucent' },
  icons: {
    icon: [{ url: brand.assets.icon, type: 'image/svg+xml' }, { url: brand.assets.icon192, sizes: '192x192', type: 'image/png' }],
    apple: [{ url: brand.assets.appleTouch, sizes: '180x180' }],
  },
  openGraph: {
    title: brand.gameName,
    description: brand.description,
    type: 'website',
    images: [{ url: brand.assets.ogImage, width: 1200, height: 630, alt: `${brand.gameName}: ${brand.tagline}` }],
  },
  twitter: { card: 'summary_large_image', title: brand.gameName, description: brand.description, images: [brand.assets.ogImage] },
  metadataBase: siteUrl(),
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: palette.bg,
  colorScheme: 'dark',
};

/** Sets the reduce-motion flag before first paint, from the saved setting or the device. */
const motionScript = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEYS.settings)})||'{}');var m=s.motion;var r=m==='reduce'||(m!=='full'&&matchMedia('(prefers-reduced-motion: reduce)').matches);document.documentElement.dataset.rm=r?'1':'0';}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: motionScript }} />
        <style dangerouslySetInnerHTML={{ __html: themeCss() }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
