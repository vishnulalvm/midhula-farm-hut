import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Midhula Farm Hut — Ornamental Fish',
  description: 'Discover the beauty beneath the water. Explore ornamental fish from Midhula Farm Hut and order on WhatsApp.',
};

export const viewport: Viewport = { themeColor: '#021019', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..600;1,9..144,300..600&family=Plus+Jakarta+Sans:wght@300..700&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
