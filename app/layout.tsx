import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/space-grotesk'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css'
import '@fontsource/ibm-plex-sans-arabic/latin-400.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'Sift — Arabic and English text tools',
  description: 'Clean up Arabic and English text: invisible characters, tatweel, diacritics, spacing, digits, punctuation, HTML and duplicate lines.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/icon.svg' }
}

export const viewport: Viewport = {
  themeColor: '#E9EEF1',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" data-theme="light">
      <body>{children}</body>
    </html>
  )
}
