import type { CanonicalComparisonResult } from '@/types';

export interface RgbaImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface ImageDifferenceBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImagePixelComparison {
  width: number;
  height: number;
  changedPixelCount: number;
  differencePercent: number;
  bounds?: ImageDifferenceBounds;
  heatmap: Uint8ClampedArray;
}

export interface ImageComparisonMetadata {
  name: string;
  mimeType?: string;
  format: string;
  size: number;
  width: number;
  height: number;
}

export function createImageComparisonResult(
  original: ImageComparisonMetadata,
  modified: ImageComparisonMetadata,
  pixels: ImagePixelComparison,
  tolerance: number,
): CanonicalComparisonResult {
  const changed = pixels.changedPixelCount > 0;
  const bounds = pixels.bounds;
  return {
    schemaVersion: 1,
    comparisonId: `image-${original.name}-${modified.name}-${pixels.width}x${pixels.height}-${pixels.changedPixelCount}`,
    comparisonType: 'image',
    inputTypes: [original.mimeType || `image/${original.format}`, modified.mimeType || `image/${modified.format}`],
    detectedTypes: ['image', 'image'],
    detectionConfidence: [1, 1],
    selectedStrategy: 'image-pixel-diff',
    capabilities: ['side-by-side', 'overlay', 'heatmap', 'wipe', 'metadata'],
    limitations: [
      'Pixel differences include image compression and browser decoding differences.',
      'Color profile and EXIF metadata are not consistently exposed by browser APIs.',
    ],
    algorithm: 'rgba-pixel-threshold',
    options: { tolerance, dimensions: `${pixels.width}x${pixels.height}` },
    status: changed ? 'different' : 'identical',
    summary: {
      identical: !changed,
      differenceCount: changed ? 1 : 0,
      insertCount: 0,
      deleteCount: 0,
      replaceCount: 0,
      otherCount: changed ? 1 : 0,
    },
    differences: changed
      ? [{
          id: 'image-diff-1',
          type: 'image-change',
          path: bounds
            ? `Pixels x:${bounds.x} y:${bounds.y} w:${bounds.width} h:${bounds.height}`
            : 'Changed pixels',
          originalValue: { name: original.name, changedPixelCount: pixels.changedPixelCount },
          modifiedValue: { name: modified.name, differencePercent: pixels.differencePercent },
        }]
      : [],
    warnings: ['Pixel changes are not necessarily meaningful visual changes.'],
    errors: [],
    metadata: {
      width: pixels.width,
      height: pixels.height,
      changedPixelCount: pixels.changedPixelCount,
      differencePercent: pixels.differencePercent,
      original,
      modified,
      bounds,
    },
  };
}

function assertImageData(image: RgbaImageData, label: string): void {
  if (!Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 1 || image.height < 1) {
    throw new Error(`${label} image dimensions must be positive integers`);
  }
  if (image.data.length !== image.width * image.height * 4) {
    throw new Error(`${label} pixel data length does not match its dimensions`);
  }
}

export async function compareImagePixels(
  original: RgbaImageData,
  modified: RgbaImageData,
  tolerance = 0,
  onProgress?: (progress: number) => void,
): Promise<ImagePixelComparison> {
  assertImageData(original, 'Original');
  assertImageData(modified, 'Modified');
  if (!Number.isInteger(tolerance) || tolerance < 0 || tolerance > 255) {
    throw new Error('Pixel tolerance must be an integer from 0 to 255');
  }

  const width = Math.max(original.width, modified.width);
  const height = Math.max(original.height, modified.height);
  const totalPixels = width * height;
  const heatmap = new Uint8ClampedArray(totalPixels * 4);
  let changedPixelCount = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  const chunkSize = 200_000;

  for (let start = 0; start < totalPixels; start += chunkSize) {
    const end = Math.min(start + chunkSize, totalPixels);
    for (let pixel = start; pixel < end; pixel++) {
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      const originalIndex = x < original.width && y < original.height
        ? (y * original.width + x) * 4
        : -1;
      const modifiedIndex = x < modified.width && y < modified.height
        ? (y * modified.width + x) * 4
        : -1;
      let difference = 0;
      for (let channel = 0; channel < 4; channel++) {
        const leftValue = originalIndex >= 0 ? original.data[originalIndex + channel] : 0;
        const rightValue = modifiedIndex >= 0 ? modified.data[modifiedIndex + channel] : 0;
        if (channel < 3) {
          const leftAlpha = originalIndex >= 0 ? original.data[originalIndex + 3] : 0;
          const rightAlpha = modifiedIndex >= 0 ? modified.data[modifiedIndex + 3] : 0;
          difference = Math.max(
            difference,
            Math.abs((leftValue * leftAlpha) / 255 - (rightValue * rightAlpha) / 255),
          );
          continue;
        }
        difference = Math.max(difference, Math.abs(leftValue - rightValue));
      }
      if (difference <= tolerance) continue;

      changedPixelCount++;
      const heatIndex = pixel * 4;
      heatmap[heatIndex] = 255;
      heatmap[heatIndex + 1] = Math.max(0, 180 - difference);
      heatmap[heatIndex + 2] = 0;
      heatmap[heatIndex + 3] = 230;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    onProgress?.(Math.round((end / totalPixels) * 100));
    if (end < totalPixels) await new Promise<void>(resolve => setTimeout(resolve, 0));
  }

  return {
    width,
    height,
    changedPixelCount,
    differencePercent: totalPixels === 0 ? 0 : (changedPixelCount / totalPixels) * 100,
    bounds: changedPixelCount
      ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
      : undefined,
    heatmap,
  };
}

export async function detectImageFormat(file: Pick<File, 'name' | 'type' | 'size' | 'slice'>): Promise<'png' | 'jpeg' | 'webp' | 'gif' | 'svg' | undefined> {
  const mime = file.type.toLowerCase();
  const bytes = new Uint8Array(await file.slice(0, Math.min(file.size, 512)).arrayBuffer());
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (String.fromCharCode(...bytes.slice(0, 6)).startsWith('GIF8')) return 'gif';
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'webp';
  const textPrefix = new TextDecoder().decode(bytes).replace(/^\uFEFF/, '').trimStart();
  if (/^(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg(?:\s|>)/i.test(textPrefix)) return 'svg';

  if (mime === 'image/png') return 'png';
  if (mime === 'image/jpeg') return 'jpeg';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  if (mime === 'image/svg+xml') return 'svg';

  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension === 'png') return 'png';
  if (extension === 'jpg' || extension === 'jpeg') return 'jpeg';
  if (extension === 'webp') return 'webp';
  if (extension === 'gif') return 'gif';
  if (extension === 'svg') return 'svg';
  return undefined;
}

