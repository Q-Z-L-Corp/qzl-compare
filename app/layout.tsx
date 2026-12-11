import type { Metadata, Viewport } from 'next';
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next"
import './globals.css';
import FeedbackWidget from '@/components/FeedbackWidget';
import Script from 'next/script';
import '@qzlcorp/react/styles.css';
import AnalyticsRouter from '@/components/AnalyticsRouter';

const BASE_URL = 'https://compare.qz-l.com';
const GA_MEASUREMENT_ID = 'G-7FLWKP07XC';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: 'Free Online File, Folder, Text & Image Comparison Tool | QZL Compare',
    template: '%s | QZL Compare',
  },
  description:
    'Compare text, files, folders, and images online for free. Find differences instantly with private, browser-based comparison tools. No installation or account required.',
  keywords: [
    'compare files online',
    'compare folders online',
    'text diff tool',
    'file difference checker',
    'online diff tool',
    'folder comparison',
    'file compare',
    'text compare',
    'diff checker',
    'free diff tool',
    'image comparison',
    'image diff',
  ],
  authors: [{ name: 'QZL Compare', url: BASE_URL }],
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  alternates: {
    canonical: BASE_URL,
  },
  openGraph: {
    type: 'website',
    url: BASE_URL,
    title: 'Free Online File, Folder, Text & Image Comparison Tool',
    description:
      'Compare text, files, folders, and images online for free. Browser-based, private, and no account required.',
    siteName: 'QZL Compare',
    images: [
      {
        url: '/og-image.svg',
        width: 1200,
        height: 630,
        alt: 'QZL Compare — browser-based file, folder, and text diff tool',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free Online File, Folder, Text & Image Comparison Tool',
    description:
      'Compare text, files, folders, and images privately in your browser. No installation or account required.',
    images: ['/og-image.svg'],
  },
  icons: {
    icon: [
      // favicon.ico is auto-detected from src/app/favicon.ico (fallback for old browsers)
      { url: '/icon.svg', type: 'image/svg+xml' },       // modern browsers prefer SVG
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Online File & Folder Compare Tool',
  alternateName: 'QZL Compare',
  description: 'Compare folders, files, and text online instantly — free, private, no install required.',
  url: BASE_URL,
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Any',
  browserRequirements: 'Requires a modern web browser with JavaScript enabled',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  featureList: [
    'Compare two folders side by side',
    'Line-by-line file diff with character-level highlights',
    'Real-time text comparison with inline editing',
    'Automatic JSON, YAML, XML, CSV, TOML, JavaScript, and TypeScript comparison',
    'Local image comparison with overlay, wipe, and pixel heatmap',
    'Gutter copy buttons to sync changes left and right',
    'All processing in browser — files are never uploaded',
    'No install, no signup required',
  ],
};

const websiteLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'QZL Compare',
  url: BASE_URL,
  description: 'Free online diff tool — compare files, folders, and text in your browser.',
};

const organizationLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'QZL Compare',
  url: BASE_URL,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" data-qzl-theme="dark">
      <head>
        <Script
          async
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}', { send_page_view: false });
          `}
        </Script>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd) }}
        />
      </head>
      <body className="min-h-full antialiased selection:bg-[#66a8ff] selection:text-[#07121d] overflow-x-hidden">
        <AnalyticsRouter />
        {children}
        <FeedbackWidget />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
