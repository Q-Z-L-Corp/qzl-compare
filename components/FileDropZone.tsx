'use client';

import { useRef, useState } from 'react';
import type { FileInfo } from '@/types';
import { formatSize } from '@/lib/formatters';

export type FileLoadState = 'empty' | 'loading' | 'loaded' | 'error';

interface FileDropZoneProps {
  side: 'left' | 'right';
  label: string;
  file: FileInfo | null;
  state: FileLoadState;
  issue?: string;
  onFiles: (files: File[]) => void;
  onRemove: () => void;
  compact?: boolean;
}

export default function FileDropZone({
  side,
  label,
  file,
  state,
  issue,
  onFiles,
  onRemove,
  compact = false,
}: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) onFiles(files);
  }

  const statusLabel =
    state === 'loading'
      ? 'Loading file…'
      : state === 'error'
        ? 'Could not load file'
        : state === 'loaded'
          ? 'Loaded'
          : 'Waiting for file';

  return (
    <section
      aria-label={`${label} file`}
      className={`relative rounded-2xl border p-5 transition-colors ${
        compact ? 'min-h-[112px] p-3' : 'min-h-[220px]'
      } ${
        dragging
          ? 'border-[var(--qzl-primary)] bg-[var(--qzl-primary-subtle)]'
          : 'border-[var(--qzl-border)] bg-[var(--qzl-surface)]'
      }`}
      onDragEnter={event => { event.preventDefault(); setDragging(true); }}
      onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDragging(true); }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        aria-label={`Choose ${label} file`}
        onChange={event => {
          const selected = Array.from(event.target.files ?? []);
          if (selected.length > 0) onFiles(selected);
          event.target.value = '';
        }}
      />

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--qzl-primary)]">
            {side === 'left' ? 'Original' : 'Modified'}
          </p>
          <h2 className="mt-1 text-lg font-bold text-[var(--qzl-text)]">{label}</h2>
        </div>
        {file && (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-lg border border-[var(--qzl-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--qzl-text-muted)] hover:border-[var(--qzl-danger-border)] hover:text-[var(--qzl-danger)]"
          >
            Remove
          </button>
        )}
      </div>

      {state === 'empty' ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`mt-3 flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--qzl-border)] px-4 text-center hover:border-[var(--qzl-primary-border)] hover:bg-[var(--qzl-primary-subtle)] ${
            compact ? 'min-h-[56px]' : 'min-h-[130px]'
          }`}
        >
          <span className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-[var(--qzl-primary-border)] bg-[var(--qzl-primary-subtle)] text-xl text-[var(--qzl-primary)]" aria-hidden="true">
            +
          </span>
          <span className="text-sm font-bold text-[var(--qzl-text)]">Drop a file here</span>
          <span className="mt-1 text-xs text-[var(--qzl-text-muted)]">or choose a file</span>
        </button>
      ) : (
        <div className="mt-5">
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${
              state === 'loaded'
                ? 'bg-[var(--qzl-success)]'
                : state === 'error'
                  ? 'bg-[var(--qzl-danger)]'
                  : 'animate-pulse bg-[var(--qzl-primary)]'
            }`} />
            <span className="text-xs font-bold text-[var(--qzl-text)]">{statusLabel}</span>
          </div>

          {file && (
            <div className="mt-3 rounded-xl border border-[var(--qzl-border)] bg-[var(--qzl-background)] p-3">
              <p className="truncate text-sm font-bold text-[var(--qzl-text)]" title={file.name}>{file.name}</p>
              <p className="mt-1 text-xs text-[var(--qzl-text-muted)]">
                {formatSize(file.size)} · {file.name.includes('.') ? file.name.split('.').pop()?.toUpperCase() : 'Text file'}
              </p>
              <button type="button" onClick={() => inputRef.current?.click()} className="mt-3 text-xs font-bold text-[var(--qzl-primary)]">
                Replace file
              </button>
            </div>
          )}

          {issue && (
            <p className="mt-3 rounded-lg border border-[var(--qzl-danger-border)] bg-[var(--qzl-danger-subtle)] px-3 py-2 text-xs text-[var(--qzl-danger)]">
              {issue}
            </p>
          )}

          {state === 'loading' && (
            <p className="mt-3 text-xs text-[var(--qzl-text-muted)]">Reading locally on this device…</p>
          )}
        </div>
      )}
    </section>
  );
}
