'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import WorkspaceHeader from '@/components/WorkspaceHeader';
import Toast from '@/components/Toast';
import { compareImagePixels, createImageComparisonResult } from '@/services/diffEngine';
import type { ImagePixelComparison } from '@/services/diffEngine';
import type { CanonicalComparisonResult } from '@/types';
import { formatSize } from '@/lib/formatters';
import { assignDroppedFiles } from '@/lib/fileDrop';
import {
  createHeatmapUrl,
  extractRgbaPixels,
  loadBrowserImage,
  releaseBrowserImage,
} from '@/lib/imageBrowser';
import type { BrowserImage } from '@/lib/imageBrowser';
import type { ToastMessage } from '@/types';
import { trackAnalyticsEvent } from '@/lib/analytics';

type Side = 'left' | 'right';
type CompareMode = 'side-by-side' | 'overlay' | 'heatmap' | 'wipe';
type Alignment = 'top-left' | 'center' | 'stretch';

const MAX_FILE_BYTES = 30 * 1024 * 1024;
const MAX_PIXELS = 4_000_000;

const EMPTY_IMAGES: Record<Side, BrowserImage | null> = { left: null, right: null };

function ImageDropTarget({
  side,
  image,
  loading,
  error,
  onFiles,
  onRemove,
}: {
  side: Side;
  image: BrowserImage | null;
  loading: boolean;
  error?: string;
  onFiles: (files: File[]) => void;
  onRemove: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const title = side === 'left' ? 'Original image' : 'Modified image';

  return (
    <div
      className={`relative rounded-xl border p-4 transition-colors ${
        dragging
          ? 'border-[var(--qzl-primary)] bg-[var(--qzl-primary-subtle)]'
          : 'border-[var(--qzl-border)] bg-[var(--qzl-surface)]'
      }`}
      onDragOver={event => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => {
        event.preventDefault();
        event.stopPropagation();
        setDragging(false);
        onFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[var(--qzl-text)]">{title}</h2>
          {image ? (
            <p className="mt-1 truncate text-xs text-[var(--qzl-text-muted)]">
              {image.file.name} · {image.width} × {image.height} · {formatSize(image.file.size)} · {image.format.toUpperCase()}
            </p>
          ) : (
            <p className="mt-1 text-xs text-[var(--qzl-text-muted)]">Drop an image here or browse</p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <label className="cursor-pointer rounded-lg border border-[var(--qzl-border)] px-3 py-1.5 text-xs font-semibold text-[var(--qzl-text)] hover:bg-[var(--qzl-surface-muted)]">
            {image ? 'Replace' : 'Browse'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.png,.jpg,.jpeg,.webp,.gif,.svg"
              className="sr-only"
              onChange={event => {
                if (event.currentTarget.files) onFiles(Array.from(event.currentTarget.files));
                event.currentTarget.value = '';
              }}
            />
          </label>
          {image && (
            <button
              type="button"
              onClick={onRemove}
              className="rounded-lg border border-[var(--qzl-border)] px-3 py-1.5 text-xs font-semibold text-[var(--qzl-text-muted)] hover:text-[var(--qzl-danger)]"
            >
              Remove
            </button>
          )}
        </div>
      </div>
      {loading && <p className="mt-2 text-xs text-[var(--qzl-primary)]" role="status">Reading and decoding image…</p>}
      {error && <p className="mt-2 text-xs text-[var(--qzl-danger)]" role="alert">{error}</p>}
    </div>
  );
}

export default function ImageComparePage() {
  const [images, setImages] = useState<Record<Side, BrowserImage | null>>(EMPTY_IMAGES);
  const [loading, setLoading] = useState<Record<Side, boolean>>({ left: false, right: false });
  const [errors, setErrors] = useState<Partial<Record<Side, string>>>({});
  const [mode, setMode] = useState<CompareMode>('side-by-side');
  const [alignment, setAlignment] = useState<Alignment>('center');
  const [tolerance, setTolerance] = useState(0);
  const [opacity, setOpacity] = useState(50);
  const [wipePosition, setWipePosition] = useState(50);
  const [pixelResult, setPixelResult] = useState<ImagePixelComparison | null>(null);
  const [canonicalResult, setCanonicalResult] = useState<CanonicalComparisonResult | null>(null);
  const [heatmapUrl, setHeatmapUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [progress, setProgress] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const generation = useRef<Record<Side, number>>({ left: 0, right: 0 });
  const analysisGeneration = useRef(0);
  const imagesRef = useRef(images);
  const heatmapRef = useRef<string | null>(null);
  const toastId = useRef(0);

  useEffect(() => {
    trackAnalyticsEvent('tool_open', { tool_type: 'image' });
  }, []);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => () => {
    releaseBrowserImage(imagesRef.current.left);
    releaseBrowserImage(imagesRef.current.right);
    if (heatmapRef.current) URL.revokeObjectURL(heatmapRef.current);
  }, []);

  const addToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = ++toastId.current;
    setToasts(current => [...current, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts(current => current.filter(toast => toast.id !== id));
  }, []);

  const loadImage = useCallback(async (side: Side, file: File) => {
    const currentGeneration = ++generation.current[side];
    analysisGeneration.current++;
    setAnalyzing(false);
    setLoading(current => ({ ...current, [side]: true }));
    setErrors(current => ({ ...current, [side]: undefined }));
    setAnalysisError('');

    if (file.size > MAX_FILE_BYTES) {
      setLoading(current => ({ ...current, [side]: false }));
      setErrors(current => ({ ...current, [side]: `File exceeds the ${formatSize(MAX_FILE_BYTES)} limit. The previous image is unchanged.` }));
      return;
    }

    try {
      const loaded = await loadBrowserImage(file);
      if (currentGeneration !== generation.current[side]) {
        releaseBrowserImage(loaded);
        return;
      }
      if (loaded.width * loaded.height > MAX_PIXELS) {
        releaseBrowserImage(loaded);
        throw new Error(`Image is ${loaded.width.toLocaleString()} × ${loaded.height.toLocaleString()} pixels. The limit is ${MAX_PIXELS.toLocaleString()} pixels.`);
      }
      const previous = imagesRef.current[side];
      releaseBrowserImage(previous);
      imagesRef.current = { ...imagesRef.current, [side]: loaded };
      setImages(current => ({ ...current, [side]: loaded }));
      setErrors(current => ({ ...current, [side]: undefined }));
      trackAnalyticsEvent('file_selected', { tool_type: 'image', side });
    } catch (error) {
      if (currentGeneration !== generation.current[side]) return;
      const message = error instanceof Error ? error.message : 'The image could not be loaded.';
      setErrors(current => ({ ...current, [side]: `${message} The previous image, if any, is unchanged.` }));
    } finally {
      if (currentGeneration === generation.current[side]) {
        setLoading(current => ({ ...current, [side]: false }));
      }
    }
  }, []);

  const removeImage = useCallback((side: Side) => {
    generation.current[side]++;
    analysisGeneration.current++;
    releaseBrowserImage(imagesRef.current[side]);
    imagesRef.current = { ...imagesRef.current, [side]: null };
    setImages(current => ({ ...current, [side]: null }));
    setLoading(current => ({ ...current, [side]: false }));
    setErrors(current => ({ ...current, [side]: undefined }));
  }, []);

  const handleDropFiles = useCallback((target: Side, files: File[]) => {
    if (!files.length) return;
    const assignment = assignDroppedFiles(target, files);
    if (assignment.ignoredCount) {
      addToast(`Only two images were used; ${assignment.ignoredCount} additional file${assignment.ignoredCount === 1 ? '' : 's'} ignored.`, 'info');
    }
    if (assignment.left) void loadImage('left', assignment.left);
    if (assignment.right) void loadImage('right', assignment.right);
  }, [addToast, loadImage]);

  const reset = useCallback(() => {
    removeImage('left');
    removeImage('right');
    setPixelResult(null);
    setCanonicalResult(null);
    setAnalysisError('');
    setProgress(0);
    if (heatmapRef.current) URL.revokeObjectURL(heatmapRef.current);
    heatmapRef.current = null;
    setHeatmapUrl(null);
  }, [removeImage]);

  useEffect(() => {
    const original = images.left;
    const modified = images.right;
    if (!original || !modified) {
      setPixelResult(null);
      setCanonicalResult(null);
      setAnalyzing(false);
      if (heatmapRef.current) URL.revokeObjectURL(heatmapRef.current);
      heatmapRef.current = null;
      setHeatmapUrl(null);
      return;
    }

    const currentGeneration = ++analysisGeneration.current;
    setAnalyzing(true);
    setAnalysisError('');
    setProgress(0);
    const width = Math.max(original.width, modified.width);
    const height = Math.max(original.height, modified.height);
    let cancelled = false;
    if (width * height > MAX_PIXELS) {
      setAnalyzing(false);
      setAnalysisError(`Aligned canvas would exceed the ${MAX_PIXELS.toLocaleString()}-pixel limit.`);
      return;
    }

    void (async () => {
      try {
        const [leftPixels, rightPixels] = [
          extractRgbaPixels(original, width, height, alignment),
          extractRgbaPixels(modified, width, height, alignment),
        ];
        const result = await compareImagePixels(
          { width, height, data: leftPixels.data },
          { width, height, data: rightPixels.data },
          tolerance,
          value => {
            if (!cancelled && currentGeneration === analysisGeneration.current) setProgress(value);
          },
        );
        if (cancelled || currentGeneration !== analysisGeneration.current) return;
        const url = await createHeatmapUrl(result.heatmap, width, height);
        if (cancelled || currentGeneration !== analysisGeneration.current) {
          URL.revokeObjectURL(url);
          return;
        }
        if (heatmapRef.current) URL.revokeObjectURL(heatmapRef.current);
        heatmapRef.current = url;
        setHeatmapUrl(url);
        setPixelResult(result);
        setCanonicalResult(createImageComparisonResult(
          {
            name: original.file.name,
            mimeType: original.file.type || undefined,
            format: original.format,
            size: original.file.size,
            width: original.width,
            height: original.height,
          },
          {
            name: modified.file.name,
            mimeType: modified.file.type || undefined,
            format: modified.format,
            size: modified.file.size,
            width: modified.width,
            height: modified.height,
          },
          result,
          tolerance,
        ));
        trackAnalyticsEvent('comparison_completed', {
          tool_type: 'image',
          success: true,
          difference_count: result.changedPixelCount,
        });
      } catch (error) {
        if (!cancelled && currentGeneration === analysisGeneration.current) {
          setAnalysisError(error instanceof Error ? error.message : 'Could not compare image pixels.');
        }
      } finally {
        if (!cancelled && currentGeneration === analysisGeneration.current) setAnalyzing(false);
      }
    })();

    return () => { cancelled = true; };
  }, [images.left, images.right, alignment, tolerance]);

  const imageWorkspaceDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    handleDropFiles('left', Array.from(event.dataTransfer.files));
  };
  const displayWidth = Math.max(images.left?.width ?? 1, images.right?.width ?? 1);
  const displayHeight = Math.max(images.left?.height ?? 1, images.right?.height ?? 1);

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <WorkspaceHeader activeHref="/images" title="Image Compare" />
      <main
        className="flex min-h-0 flex-1 flex-col overflow-auto bg-[var(--qzl-background)]"
        onDragOver={event => event.preventDefault()}
        onDrop={imageWorkspaceDrop}
      >
        <section className="grid shrink-0 grid-cols-1 gap-3 border-b border-[var(--qzl-border)] p-3 md:grid-cols-2" aria-label="Select images">
          <ImageDropTarget
            side="left"
            image={images.left}
            loading={loading.left}
            error={errors.left}
            onFiles={files => handleDropFiles('left', files)}
            onRemove={() => removeImage('left')}
          />
          <ImageDropTarget
            side="right"
            image={images.right}
            loading={loading.right}
            error={errors.right}
            onFiles={files => handleDropFiles('right', files)}
            onRemove={() => removeImage('right')}
          />
        </section>

        <section className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--qzl-border)] px-3 py-2" aria-label="Image comparison options">
          <div className="flex rounded-lg border border-[var(--qzl-border)] p-0.5">
            {([
              ['side-by-side', 'Side by side'],
              ['overlay', 'Overlay'],
              ['heatmap', 'Heatmap'],
              ['wipe', 'Wipe'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setMode(value)}
                aria-pressed={mode === value}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                  mode === value
                    ? 'bg-[var(--qzl-primary)] text-white'
                    : 'text-[var(--qzl-text-muted)] hover:bg-[var(--qzl-surface-muted)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-xs text-[var(--qzl-text-muted)]">
            Alignment
            <select
              value={alignment}
              onChange={event => setAlignment(event.target.value as Alignment)}
              className="rounded-md border border-[var(--qzl-border)] bg-[var(--qzl-surface)] px-2 py-1.5 text-xs text-[var(--qzl-text)]"
            >
              <option value="top-left">Pad · top left</option>
              <option value="center">Pad · center</option>
              <option value="stretch">Scale to fit</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-[var(--qzl-text-muted)]">
            Pixel tolerance
            <input
              type="range"
              min="0"
              max="32"
              value={tolerance}
              onChange={event => setTolerance(Number(event.target.value))}
              aria-label="Pixel difference tolerance"
            />
            <span className="w-5 tabular-nums">{tolerance}</span>
          </label>
          {mode === 'overlay' && (
            <label className="flex items-center gap-2 text-xs text-[var(--qzl-text-muted)]">
              Modified opacity
              <input
                type="range"
                min="0"
                max="100"
                value={opacity}
                onChange={event => setOpacity(Number(event.target.value))}
                aria-label="Overlay opacity"
              />
              <span className="w-8 tabular-nums">{opacity}%</span>
            </label>
          )}
          {mode === 'wipe' && (
            <label className="flex items-center gap-2 text-xs text-[var(--qzl-text-muted)]">
              Wipe position
              <input
                type="range"
                min="0"
                max="100"
                value={wipePosition}
                onChange={event => setWipePosition(Number(event.target.value))}
                aria-label="Image wipe position"
              />
              <span className="w-8 tabular-nums">{wipePosition}%</span>
            </label>
          )}
          <span className="flex-1" />
          <button
            type="button"
            onClick={reset}
            disabled={!images.left && !images.right}
            className="rounded-md border border-[var(--qzl-border)] px-3 py-1.5 text-xs font-semibold text-[var(--qzl-text-muted)] hover:text-[var(--qzl-text)] disabled:opacity-40"
          >
            Reset
          </button>
        </section>

        {analyzing && (
          <p className="shrink-0 px-4 py-2 text-xs text-[var(--qzl-primary)]" role="status">
            Comparing pixels… {progress}%
          </p>
        )}
        {analysisError && <p className="shrink-0 px-4 py-2 text-xs text-[var(--qzl-danger)]" role="alert">{analysisError}</p>}

        <section className="min-h-[320px] flex-1 overflow-auto p-3 sm:p-5" aria-label="Image comparison preview">
          {!images.left && !images.right ? (
            <div className="grid h-full min-h-[320px] place-items-center rounded-xl border border-dashed border-[var(--qzl-border)] bg-[var(--qzl-surface)] p-8 text-center">
              <div>
                <p className="text-lg font-bold text-[var(--qzl-text)]">Compare images visually</p>
                <p className="mt-2 max-w-lg text-sm leading-6 text-[var(--qzl-text-muted)]">
                  Select one image on each side, or drop two images anywhere in this workspace. Processing stays in your browser.
                </p>
              </div>
            </div>
          ) : mode !== 'side-by-side' && (!images.left || !images.right) ? (
            <div className="grid h-full min-h-[320px] place-items-center rounded-xl border border-dashed border-[var(--qzl-border)] bg-[var(--qzl-surface)] p-8 text-center">
              <p className="text-sm text-[var(--qzl-text-muted)]">Select both Original and Modified images to use {mode.replace('-', ' ')} mode.</p>
            </div>
          ) : mode === 'side-by-side' ? (
            <div className="grid h-full min-h-[320px] grid-cols-1 gap-3 lg:grid-cols-2">
              {(['left', 'right'] as const).map(side => {
                const image = images[side];
                return (
                  <figure key={side} className="flex min-h-[300px] flex-col overflow-hidden rounded-xl border border-[var(--qzl-border)] bg-[var(--qzl-surface)]">
                    <figcaption className="border-b border-[var(--qzl-border)] px-3 py-2 text-xs font-bold text-[var(--qzl-text-muted)]">
                      {side === 'left' ? 'Original' : 'Modified'}
                    </figcaption>
                    <div className="grid flex-1 place-items-center overflow-auto p-3">
                      {image ? <Image src={image.src} alt={`${side === 'left' ? 'Original' : 'Modified'} image preview`} width={image.width} height={image.height} unoptimized className="max-h-[65vh] max-w-full object-contain" /> : <p className="text-sm text-[var(--qzl-text-soft)]">Select an image</p>}
                    </div>
                  </figure>
                );
              })}
            </div>
          ) : images.left && images.right && (
            <div className="mx-auto max-w-6xl">
              <div
                className="relative mx-auto overflow-hidden rounded-xl border border-[var(--qzl-border)] bg-[var(--qzl-surface-muted)]"
                style={{ aspectRatio: `${displayWidth} / ${displayHeight}`, maxHeight: '68vh' }}
              >
                {mode === 'heatmap' ? (
                  heatmapUrl ? (
                    <Image src={heatmapUrl} alt="Pixel difference heatmap; changed pixels are highlighted red" width={pixelResult?.width ?? displayWidth} height={pixelResult?.height ?? displayHeight} unoptimized className="h-full w-full object-contain" />
                  ) : <p className="grid h-full place-items-center text-sm text-[var(--qzl-text-muted)]">Heatmap is being generated…</p>
                ) : (
                  <>
                    <Image
                      src={images.left.src}
                      alt="Original image"
                      width={displayWidth}
                      height={displayHeight}
                      unoptimized
                      className={`absolute inset-0 h-full w-full ${alignment === 'stretch' ? 'object-fill' : 'object-contain'}`}
                      style={{ objectPosition: alignment === 'top-left' ? 'top left' : 'center' }}
                    />
                    <Image
                      src={images.right.src}
                      alt="Modified image"
                      width={displayWidth}
                      height={displayHeight}
                      unoptimized
                      className={`absolute inset-0 h-full w-full ${alignment === 'stretch' ? 'object-fill' : 'object-contain'}`}
                      style={{
                        objectPosition: alignment === 'top-left' ? 'top left' : 'center',
                        ...(mode === 'overlay'
                          ? { opacity: opacity / 100 }
                          : { clipPath: `inset(0 ${100 - wipePosition}% 0 0)` }),
                      }}
                    />
                    {mode === 'wipe' && (
                      <div
                        className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-white shadow"
                        style={{ left: `${wipePosition}%` }}
                        aria-hidden="true"
                      />
                    )}
                  </>
                )}
              </div>
              <div className="mt-2 flex justify-between text-[10px] font-semibold text-[var(--qzl-text-muted)]">
                <span>Original</span>
                <span>Modified</span>
              </div>
            </div>
          )}
        </section>

        <section className="grid shrink-0 gap-3 border-t border-[var(--qzl-border)] bg-[var(--qzl-surface)] p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-label="Image comparison summary">
          <div className="rounded-lg border border-[var(--qzl-border)] p-3">
            <h2 className="text-xs font-bold text-[var(--qzl-text)]">Pixel differences</h2>
            <p className="mt-1 text-sm text-[var(--qzl-text-muted)]">
              {!images.left || !images.right
                ? 'Select both images to compare pixels.'
                : analyzing
                  ? `Analysis progress: ${progress}%`
                  : pixelResult
                    ? `${pixelResult.changedPixelCount.toLocaleString()} changed pixels · ${pixelResult.differencePercent.toFixed(3)}%`
                    : analysisError || 'No pixel analysis available.'}
            </p>
            {pixelResult?.bounds && (
              <p className="mt-1 text-xs text-[var(--qzl-text-muted)]">
                Difference bounds: x {pixelResult.bounds.x}, y {pixelResult.bounds.y}, {pixelResult.bounds.width} × {pixelResult.bounds.height}
              </p>
            )}
            {canonicalResult && !analyzing && (
              <p className={`mt-1 text-[10px] font-semibold ${canonicalResult.status === 'identical' ? 'text-[var(--qzl-success)]' : 'text-[var(--qzl-primary)]'}`}>
                Result: {canonicalResult.status} · {canonicalResult.selectedStrategy}
              </p>
            )}
            <p className="mt-1 text-[10px] leading-4 text-[var(--qzl-text-soft)]">
              Pixel differences include compression and rendering changes; they do not necessarily indicate meaningful visual changes.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--qzl-border)] p-3">
            <h2 className="mb-2 text-xs font-bold text-[var(--qzl-text)]">Image metadata</h2>
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1 text-[10px]">
              <span className="text-[var(--qzl-text-soft)]">Property</span><span className="text-[var(--qzl-text-muted)]">Original</span><span className="text-[var(--qzl-text-muted)]">Modified</span>
              <span className="text-[var(--qzl-text-soft)]">Dimensions</span><span>{images.left ? `${images.left.width} × ${images.left.height}` : '—'}</span><span>{images.right ? `${images.right.width} × ${images.right.height}` : '—'}</span>
              <span className="text-[var(--qzl-text-soft)]">Format / size</span><span>{images.left ? `${images.left.format.toUpperCase()} · ${formatSize(images.left.file.size)}` : '—'}</span><span>{images.right ? `${images.right.format.toUpperCase()} · ${formatSize(images.right.file.size)}` : '—'}</span>
            </div>
            <p className="mt-2 text-[10px] leading-4 text-[var(--qzl-text-soft)]">
              The browser normalizes decoded pixels for comparison. Color-profile and EXIF metadata are not consistently exposed by browser image APIs.
            </p>
          </div>
        </section>
        <p className="px-4 py-2 text-[10px] text-[var(--qzl-text-soft)]">
          GIFs are compared as a decoded still frame. Canvas pixel analysis is limited to {MAX_PIXELS.toLocaleString()} aligned pixels.{' '}
          <Link href="/docs" className="text-[var(--qzl-primary)] hover:underline">Image comparison details</Link>
        </p>
      </main>
      <Toast toasts={toasts} onRemove={removeToast} />
    </div>
  );
}
