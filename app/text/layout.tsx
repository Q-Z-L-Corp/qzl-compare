import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Free Online Text Comparison Tool',
  description:
    'Paste or type text into two editors and compare it instantly. Free browser-based text diff with side-by-side results, character highlights, and no uploads.',
  keywords: ['text compare', 'text diff', 'compare text online', 'text difference checker', 'online text diff', 'paste and compare'],
  alternates: { canonical: 'https://compare.qz-l.com/text' },
  openGraph: {
    title: 'Free Online Text Comparison Tool',
    description: 'Paste text into two editors and see real-time diff highlighting with character-level changes.',
    url: 'https://compare.qz-l.com/text',
  },
};

export default function TextCompareLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
