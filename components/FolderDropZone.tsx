'use client';

import { useState } from 'react';

interface FolderDropZoneProps {
  side: 'left' | 'right';
  label: string;
  folderName?: string;
  onBrowse: () => void;
  onHandle: (handle: FileSystemDirectoryHandle) => void;
  onRemove: () => void;
  supported: boolean;
  compact?: boolean;
}

export default function FolderDropZone({
  side,
  label,
  folderName,
  onBrowse,
  onHandle,
  onRemove,
  supported,
  compact = false,
}: FolderDropZoneProps) {
  const [dragging, setDragging] = useState(false);

  async function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    for (const item of Array.from(event.dataTransfer.items)) {
      const handleGetter = (item as unknown as {
        getAsFileSystemHandle?: () => Promise<FileSystemHandle>;
      }).getAsFileSystemHandle;
      if (handleGetter) {
        const handle = await handleGetter.call(item);
        if (handle?.kind === 'directory') {
          onHandle(handle as FileSystemDirectoryHandle);
          return;
        }
      }
    }
  }

  return (
    <section
      aria-label={`${label} folder`}
      className={`rounded-2xl border p-4 transition-colors ${
        dragging
          ? 'border-[var(--qzl-primary)] bg-[var(--qzl-primary-subtle)]'
          : 'border-[var(--qzl-border)] bg-[var(--qzl-surface)]'
      } ${compact ? 'min-h-[112px]' : 'min-h-[220px]'}`}
      onDragEnter={event => { event.preventDefault(); setDragging(true); }}
      onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDragging(true); }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={handleDrop}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--qzl-primary)]">
            {side === 'left' ? 'Original' : 'Modified'}
          </p>
          <h2 className="mt-1 text-lg font-bold text-[var(--qzl-text)]">{label}</h2>
        </div>
        {folderName && (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-lg border border-[var(--qzl-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--qzl-text-muted)] hover:border-[var(--qzl-danger-border)] hover:text-[var(--qzl-danger)]"
          >
            Remove
          </button>
        )}
      </div>

      {folderName ? (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-[var(--qzl-border)] bg-[var(--qzl-background)] p-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--qzl-primary-subtle)] text-lg" aria-hidden="true">📁</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-[var(--qzl-text)]" title={folderName}>{folderName}</p>
            <p className="mt-1 text-xs text-[var(--qzl-success)]">Folder loaded</p>
          </div>
          <button type="button" onClick={onBrowse} disabled={!supported} className="text-xs font-bold text-[var(--qzl-primary)] disabled:cursor-not-allowed disabled:opacity-40">
            Replace
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onBrowse}
          disabled={!supported}
          className={`mt-4 flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--qzl-border)] px-4 text-center hover:border-[var(--qzl-primary-border)] hover:bg-[var(--qzl-primary-subtle)] disabled:cursor-not-allowed disabled:opacity-50 ${
            compact ? 'min-h-[56px]' : 'min-h-[130px]'
          }`}
        >
          <span className="mb-2 text-xl" aria-hidden="true">📁</span>
          <span className="text-sm font-bold text-[var(--qzl-text)]">
            {supported ? 'Choose folder' : 'Folder picker unavailable'}
          </span>
          <span className="mt-1 text-xs text-[var(--qzl-text-muted)]">
            {supported ? 'or drag a folder here' : 'Use Chrome or Edge'}
          </span>
        </button>
      )}
    </section>
  );
}
