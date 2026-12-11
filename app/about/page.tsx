import type { Metadata } from 'next';
import Link from 'next/link';
import PublicPageHeader from '@/components/PublicPageHeader';

export const metadata: Metadata = {
  title: 'About',
  description: 'About QZL Compare, a free browser-based text, file, and folder comparison tool.',
  alternates: { canonical: 'https://compare.qz-l.com/about' },
};

export default function AboutPage() {
  return (
    <>
      <PublicPageHeader title="About" />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-3xl px-5 py-12 sm:px-8">
      <article className="space-y-6 text-sm leading-7 text-[var(--qzl-text-muted)]">
        <header>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--qzl-primary)]">About</p>
          <h1 className="text-4xl font-bold tracking-tight text-[var(--qzl-text)]">QZL Compare</h1>
        </header>
        <p>QZL Compare is a free browser-based tool for comparing text, individual files, and folder structures. It is designed for developers and everyday users who want fast, understandable results without installing desktop software or creating an account.</p>
        <p>Comparison processing happens on the user&apos;s device. Text can be pasted directly, files can be opened and exported through supported browser APIs, and folders can be scanned and filtered in supported Chromium-based browsers.</p>
        <nav aria-label="Explore QZL Compare" className="flex flex-wrap gap-3 pt-2">
          <Link className="rounded-lg border border-[var(--qzl-border)] px-4 py-2 text-[var(--qzl-text)] no-underline hover:border-[var(--qzl-primary-border)]" href="/text">Compare text</Link>
          <Link className="rounded-lg border border-[var(--qzl-border)] px-4 py-2 text-[var(--qzl-text)] no-underline hover:border-[var(--qzl-primary-border)]" href="/files">Compare files</Link>
          <Link className="rounded-lg border border-[var(--qzl-border)] px-4 py-2 text-[var(--qzl-text)] no-underline hover:border-[var(--qzl-primary-border)]" href="/folders">Compare folders</Link>
        </nav>
      </article>
      </main>
      <footer className="border-t border-[var(--qzl-border)] px-5 py-5 text-xs text-[var(--qzl-text-muted)]">
        <nav aria-label="Footer" className="mx-auto flex max-w-3xl flex-wrap gap-4">
          <Link href="/docs" className="hover:text-[var(--qzl-text)]">Documentation</Link>
          <Link href="/privacy" className="hover:text-[var(--qzl-text)]">Privacy</Link>
          <Link href="/terms" className="hover:text-[var(--qzl-text)]">Terms</Link>
        </nav>
      </footer>
    </>
  );
}
