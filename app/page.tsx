'use client';

import Link from 'next/link';
import { Badge, Card } from '@qzlcorp/react';

type SessionType = {
  id: string;
  name: string;
  icon: string;
  description: string;
  href: string;
  color: string;
  keywords: string[];
};

const SESSION_TYPES: SessionType[] = [
  {
    id: 'images',
    name: 'Image Compare',
    icon: '🖼️',
    description: 'Compare PNG, JPEG, WebP, GIF, and SVG images with overlays, wipes, pixel heatmaps, and metadata.',
    href: '/images',
    color: 'var(--qzl-primary)',
    keywords: ['image', 'photo', 'picture', 'visual', 'pixel'],
  },
  {
    id: "folders",
    name: 'Folder Compare',
    icon: '📁',
    description: 'Compare the contents of two folders side by side. Identifies files that are different, added, or removed between directories.',
    href: '/folders',
    color: 'var(--qzl-primary)',
    keywords: ['folder', 'directory', 'dir', 'tree'],
  },
  {
    id: "files",
    name: 'File Compare',
    icon: '📄',
    description: 'Compare two individual files with line-by-line diff highlighting, inline character-level changes, and file sync capabilities.',
    href: '/files',
    color: 'var(--qzl-primary)',
    keywords: ['file', 'diff', 'merge', 'sync'],
  },
  {
    id: "text",
    name: 'Text Compare',
    icon: '📝',
    description: 'Paste or type text directly into two editors and see differences highlighted in real-time. No file system access required.',
    href: '/text',
    color: 'var(--qzl-success)',
    keywords: ['text', 'paste', 'clipboard', 'string'],
  },
];

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-y-auto bg-[var(--qzl-background)]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 top-[-240px] h-[520px] w-[520px] rounded-full bg-[color-mix(in_srgb,var(--qzl-primary)_10%,transparent)] blur-3xl" />
        <div className="absolute right-[-180px] bottom-[-260px] h-[600px] w-[600px] rounded-full bg-[color-mix(in_srgb,var(--qzl-accent)_8%,transparent)] blur-3xl" />
      </div>

      <header className="relative z-10 flex h-16 items-center justify-between border-b border-[var(--qzl-border)] px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3 no-underline" aria-label="QZL Compare home">
          <div className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--qzl-primary-border)] bg-[var(--qzl-primary-subtle)] text-[var(--qzl-primary)]">
            <span className="text-lg font-black">Q</span>
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-[var(--qzl-text)]">QZL Compare</div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--qzl-text-muted)]">Diff workspace</div>
          </div>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Primary navigation">
          <Link href="/text" className="rounded-lg px-2 py-2 text-xs font-semibold text-[var(--qzl-text-muted)] no-underline hover:bg-[var(--qzl-surface-muted)] hover:text-[var(--qzl-text)] sm:px-3">Text &amp; Code</Link>
          <Link href="/files" className="rounded-lg px-2 py-2 text-xs font-semibold text-[var(--qzl-text-muted)] no-underline hover:bg-[var(--qzl-surface-muted)] hover:text-[var(--qzl-text)] sm:px-3">Files</Link>
          <Link href="/folders" className="rounded-lg px-2 py-2 text-xs font-semibold text-[var(--qzl-text-muted)] no-underline hover:bg-[var(--qzl-surface-muted)] hover:text-[var(--qzl-text)] sm:px-3">Folders</Link>
          <Link href="/images" className="rounded-lg px-2 py-2 text-xs font-semibold text-[var(--qzl-text-muted)] no-underline hover:bg-[var(--qzl-surface-muted)] hover:text-[var(--qzl-text)] sm:px-3">Images</Link>
          <Link href="/docs" className="hidden rounded-lg px-3 py-2 text-xs font-semibold text-[var(--qzl-text-muted)] no-underline hover:bg-[var(--qzl-surface-muted)] hover:text-[var(--qzl-text)] md:block">Help</Link>
          <Badge variant="success" className="hidden lg:inline-flex">Private by design</Badge>
        </nav>
      </header>

      <main className="relative z-10 mx-auto flex max-w-[1180px] flex-col px-5 py-8 sm:px-8 sm:py-10">
        <div className="mb-7">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[var(--qzl-primary)]">Free browser comparison</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Compare Files, Folders, Text &amp; Images — Instantly.</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--qzl-text-muted)]">
            A free, private comparison tool. No installation. No account. Your files stay on your device.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {SESSION_TYPES.map((session, index) => (
            <Link
              key={session.id}
              href={session.href}
              className="group no-underline"
              aria-label={`Open ${session.name}`}
            >
              <Card elevated className="home-tool-card h-full p-5 sm:p-6">
                <div className="mb-8 flex items-start justify-between">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl border border-[var(--qzl-primary-border)] bg-[var(--qzl-primary-subtle)] text-xl">
                    {session.id === 'images' ? '▧' : session.id === 'folders' ? '▥' : session.id === 'files' ? '≡' : 'T'}
                  </div>
                  <span className="text-xs font-bold text-[var(--qzl-text-soft)]">0{index + 1}</span>
                </div>
                <h2 className="mb-2 text-xl font-bold text-[var(--qzl-text)]">{session.name}</h2>
                <p className="min-h-[72px] text-sm leading-6 text-[var(--qzl-text-muted)]">{session.description}</p>
                <div className="mt-5 flex items-center justify-between border-t border-[var(--qzl-border)] pt-4">
                  <span className="text-xs font-bold text-[var(--qzl-primary)]">Open workspace</span>
                  <span className="grid h-8 w-8 place-items-center rounded-full border border-[var(--qzl-border)] text-sm transition group-hover:border-[var(--qzl-primary)] group-hover:bg-[var(--qzl-primary)] group-hover:text-[var(--qzl-primary-foreground)]">→</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>

        <div className="mt-auto pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--qzl-border)] pt-5">
            <div className="flex items-center gap-5 text-xs text-[var(--qzl-text-muted)]">
              <span><strong className="text-[var(--qzl-success)]">●</strong> 100% local</span>
              <span>No account required</span>
              <span>No uploads</span>
            </div>
            <Link
              href="/text"
              className="text-xs font-bold text-[var(--qzl-primary)] no-underline hover:underline"
            >
              Quick text compare →
            </Link>
          </div>
        </div>

        <section className="mt-8 grid gap-5 border-t border-[var(--qzl-border)] pt-7 md:grid-cols-2" aria-label="About QZL Compare">
          <div>
            <h2 className="mb-2 text-lg font-bold text-[var(--qzl-text)]">Browser-based comparison</h2>
            <p className="text-sm leading-6 text-[var(--qzl-text-muted)]">
              Paste text or open text-readable files and folders directly in your browser. Comparison processing stays on your device; no comparison upload is required.
            </p>
          </div>
          <div>
            <h2 className="mb-2 text-lg font-bold text-[var(--qzl-text)]">Built for practical diff work</h2>
            <p className="text-sm leading-6 text-[var(--qzl-text-muted)]">
              Navigate differences, compare line or character changes, filter folder results, and export supported results. Directory selection requires a compatible browser.
            </p>
          </div>
        </section>
        <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--qzl-border)] pt-5 text-xs text-[var(--qzl-text-muted)]">
          <Link className="hover:text-[var(--qzl-text)]" href="/about">About</Link>
          <Link className="hover:text-[var(--qzl-text)]" href="/docs">Documentation</Link>
          <Link className="hover:text-[var(--qzl-text)]" href="/privacy">Privacy</Link>
          <Link className="hover:text-[var(--qzl-text)]" href="/terms">Terms</Link>
        </footer>
      </main>
    </div>
  );
}
