import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/instrument-sans/index.css';
import '@fontsource-variable/caveat/index.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Il est 20 h',
  description:
    'Il est 20 h, le chantier est fini, pas vous. Claude prépare, vous vérifiez, vous signez, et vous rentrez chez vous.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0B0D12' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
