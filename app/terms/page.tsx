import type { Metadata } from 'next';
import Link from 'next/link';
import PublicPageHeader from '@/components/PublicPageHeader';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms for using QZL Compare, a free browser-based comparison tool.',
  alternates: { canonical: 'https://compare.qz-l.com/terms' },
};

export default function TermsPage() {
  return (
    <>
      <PublicPageHeader title="Terms of Service" />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-3xl px-5 py-12 sm:px-8">
      <article className="space-y-8 text-sm leading-7 text-[var(--qzl-text-muted)]">
        <header>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--qzl-primary)]">Legal</p>
          <h1 className="text-4xl font-bold tracking-tight text-[var(--qzl-text)]">Terms of Service</h1>
        </header>
        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Permitted use</h2>
          <p>Use QZL Compare only with content you are authorized to access and for lawful purposes. You remain responsible for your files and comparison output.</p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">No warranties</h2>
          <p>The service is provided without warranties. Comparison results can be affected by encodings, line endings, browser support, permissions, and file size. Review important results before relying on them.</p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Availability and changes</h2>
          <p>Features may change or become unavailable. We may update these terms as the product evolves.</p>
        </section>
      </article>
      </main>
      <footer className="border-t border-[var(--qzl-border)] px-5 py-5 text-xs text-[var(--qzl-text-muted)]">
        <nav aria-label="Footer" className="mx-auto flex max-w-3xl flex-wrap gap-4">
          <Link href="/docs" className="hover:text-[var(--qzl-text)]">Documentation</Link>
          <Link href="/about" className="hover:text-[var(--qzl-text)]">About</Link>
          <Link href="/privacy" className="hover:text-[var(--qzl-text)]">Privacy</Link>
        </nav>
      </footer>
    </>
  );
}
