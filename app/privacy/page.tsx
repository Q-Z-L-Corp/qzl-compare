import type { Metadata } from 'next';
import Link from 'next/link';
import PublicPageHeader from '@/components/PublicPageHeader';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Learn how QZL Compare processes files and text, uses analytics, and handles optional feedback submissions.',
  alternates: { canonical: 'https://compare.qz-l.com/privacy' },
};

export default function PrivacyPage() {
  return (
    <>
      <PublicPageHeader title="Privacy Policy" />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-3xl px-5 py-12 sm:px-8">
      <article className="space-y-8 text-sm leading-7 text-[var(--qzl-text-muted)]">
        <header>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--qzl-primary)]">Legal</p>
          <h1 className="text-4xl font-bold tracking-tight text-[var(--qzl-text)]">Privacy Policy</h1>
        </header>

        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Comparison processing</h2>
          <p>Text, file, and folder comparison is performed in your browser. QZL Compare does not upload selected file contents or entered text to an application server for comparison.</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Browser storage</h2>
          <p>Recent tool selections may be stored in localStorage. Folder workspace tabs may be stored in sessionStorage. You can remove this data through your browser settings.</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Analytics</h2>
          <p>We use Google Analytics 4 to understand aggregate use of the website. Analytics events do not include file contents, entered text, filenames, or file paths.</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Feedback</h2>
          <p>If you submit feedback, the title, description, and optional email you provide are sent to our feedback service and may be filed as a GitHub issue. Do not submit passwords, private keys, personal data, or sensitive comparison content.</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Third-party requests</h2>
          <p>Loading the site may request assets and analytics scripts from service providers. These requests are governed by each provider&apos;s privacy and data-processing terms.</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">Contact</h2>
          <p>Questions about privacy can be submitted through the feedback control in the application.</p>
        </section>

      </article>
      </main>
      <footer className="border-t border-[var(--qzl-border)] px-5 py-5 text-xs text-[var(--qzl-text-muted)]">
        <nav aria-label="Footer" className="mx-auto flex max-w-3xl flex-wrap gap-4">
          <Link href="/docs" className="hover:text-[var(--qzl-text)]">Documentation</Link>
          <Link href="/about" className="hover:text-[var(--qzl-text)]">About</Link>
          <Link href="/terms" className="hover:text-[var(--qzl-text)]">Terms</Link>
        </nav>
      </footer>
    </>
  );
}
