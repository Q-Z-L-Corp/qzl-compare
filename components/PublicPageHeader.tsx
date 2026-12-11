import Link from 'next/link';

interface PublicPageHeaderProps {
  title: string;
}

export default function PublicPageHeader({ title }: PublicPageHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--qzl-border)] bg-[var(--qzl-background)]/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-3 px-5 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2 no-underline" aria-label="Back to QZL Compare">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--qzl-primary-border)] bg-[var(--qzl-primary-subtle)] text-sm font-black text-[var(--qzl-primary)]">Q</span>
            <span className="hidden text-sm font-bold text-[var(--qzl-text)] sm:inline">QZL Compare</span>
          </Link>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-xs">
            <Link href="/" className="hidden text-[var(--qzl-text-muted)] no-underline hover:text-[var(--qzl-text)] sm:inline">Home</Link>
            <span className="hidden text-[var(--qzl-text-soft)] sm:inline">›</span>
            <span className="truncate font-semibold text-[var(--qzl-text)]">{title}</span>
          </nav>
        </div>
        <nav aria-label="Public page navigation" className="flex shrink-0 items-center gap-1">
          <Link href="/text" className="hidden rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--qzl-text-muted)] no-underline hover:bg-[var(--qzl-surface-muted)] hover:text-[var(--qzl-text)] md:block">Text</Link>
          <Link href="/files" className="hidden rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--qzl-text-muted)] no-underline hover:bg-[var(--qzl-surface-muted)] hover:text-[var(--qzl-text)] md:block">Files</Link>
          <Link href="/folders" className="hidden rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--qzl-text-muted)] no-underline hover:bg-[var(--qzl-surface-muted)] hover:text-[var(--qzl-text)] md:block">Folders</Link>
          <Link
            href="/"
            className="ml-1 rounded-lg border border-[var(--qzl-border)] px-3 py-2 text-xs font-bold text-[var(--qzl-text)] no-underline hover:border-[var(--qzl-primary-border)] hover:bg-[var(--qzl-primary-subtle)]"
          >
            ← Back
          </Link>
        </nav>
      </div>
    </header>
  );
}

