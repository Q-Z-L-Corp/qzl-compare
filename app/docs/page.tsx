import type { Metadata } from 'next';
import Link from 'next/link';
import PublicPageHeader from '@/components/PublicPageHeader';

export const metadata: Metadata = {
  title: 'Documentation',
  description: 'How to use QZL Compare text, file, folder, and image comparison tools, including automatic format detection and browser support.',
  alternates: { canonical: 'https://compare.qz-l.com/docs' },
};

export default function DocsPage() {
  return (
    <>
      <PublicPageHeader title="Documentation" />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-3xl px-5 py-12 sm:px-8">
      <article className="space-y-8 text-sm leading-7 text-[var(--qzl-text-muted)]">
        <header>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--qzl-primary)]">Documentation</p>
          <h1 className="text-4xl font-bold tracking-tight text-[var(--qzl-text)]">Using QZL Compare</h1>
        </header>
        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]"><Link className="text-inherit no-underline" href="/text">Text &amp; code comparison</Link></h2>
          <p>Enter or paste content into the two editors. Automatic detection selects JSON, YAML, XML, CSV/TSV, TOML, JavaScript, or TypeScript comparison when both inputs validate as the same supported format; otherwise it uses ordinary line diff. Use the strategy selector to override detection. JavaScript and TypeScript structure comparison is syntax-aware, not semantic analysis.</p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]"><Link className="text-inherit no-underline" href="/files">File comparison</Link></h2>
          <p>Select or drop two text-readable files. File reads and comparisons stay local. The same content detection and comparison strategies used by Text &amp; Code are used here; image files should be opened in Image Compare.</p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]"><Link className="text-inherit no-underline" href="/images">Image comparison</Link></h2>
          <p>Compare PNG, JPEG, WebP, static GIF frames, and sanitized SVGs using side-by-side, overlay, pixel heatmap, or wipe views. Pixel alignment and tolerance are configurable. Image decoding and pixel analysis happen in the browser; very large images are capped to protect memory.</p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]"><Link className="text-inherit no-underline" href="/folders">Folder comparison</Link></h2>
          <p>Select two directories to scan files recursively. Results identify identical, different, left-only, and right-only entries. Browser permission support varies; Chrome and Edge generally provide the strongest support. Firefox and Safari may not support directory selection APIs.</p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Privacy model</h2>
          <p>Comparison operations run locally and do not upload file contents to the application server. Feedback submissions are separate and send only information entered into the feedback form.</p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Agent and browser use</h2>
          <p>Open a tool route, select or enter content, and use the visible controls. QZL Compare does not provide a public comparison API. Browser automation should use the public interface and must respect local file permissions.</p>
        </section>
      </article>
      </main>
      <footer className="border-t border-[var(--qzl-border)] px-5 py-5 text-xs text-[var(--qzl-text-muted)]">
        <nav aria-label="Footer" className="mx-auto flex max-w-3xl flex-wrap gap-4">
          <Link href="/about" className="hover:text-[var(--qzl-text)]">About</Link>
          <Link href="/privacy" className="hover:text-[var(--qzl-text)]">Privacy</Link>
          <Link href="/terms" className="hover:text-[var(--qzl-text)]">Terms</Link>
        </nav>
      </footer>
    </>
  );
}
