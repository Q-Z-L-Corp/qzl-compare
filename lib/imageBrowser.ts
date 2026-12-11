import { detectImageFormat } from '@/services/diffEngine/imageComparison';

export type BrowserImageFormat = 'png' | 'jpeg' | 'webp' | 'gif' | 'svg';
export type BrowserImageSource = ImageBitmap | HTMLImageElement;

export interface BrowserImage {
  file: File;
  src: string;
  source: BrowserImageSource;
  width: number;
  height: number;
  format: BrowserImageFormat;
}

export async function loadBrowserImage(file: File): Promise<BrowserImage> {
  const format = await detectImageFormat(file);
  if (!format) throw new Error('Unsupported image. Choose PNG, JPEG, WebP, GIF, or SVG.');

  let blob: Blob = file;
  if (format === 'svg') {
    const rawSvg = await file.text();
    const { default: DOMPurify } = await import('dompurify');
    const safeSvg = DOMPurify.sanitize(rawSvg, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ['script', 'style', 'foreignObject', 'iframe', 'object', 'embed'],
      FORBID_ATTR: ['style', 'href', 'xlink:href'],
    });
    if (!/<svg(?:\s|>)/i.test(safeSvg)) throw new Error('The SVG file does not contain a valid SVG root after sanitization.');
    blob = new Blob([safeSvg], { type: 'image/svg+xml' });
  }

  const src = URL.createObjectURL(blob);
  try {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(blob);
        if (bitmap.width < 1 || bitmap.height < 1) {
          bitmap.close();
          throw new Error('The image has invalid dimensions.');
        }
        return { file, src, source: bitmap, width: bitmap.width, height: bitmap.height, format };
      } catch (error) {
        if (error instanceof Error && error.message.includes('invalid dimensions')) throw error;
      }
    }

    const image = await decodeWithImageElement(src);
    if (image.naturalWidth < 1 || image.naturalHeight < 1) throw new Error('The image has invalid dimensions.');
    return {
      file,
      src,
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      format,
    };
  } catch (error) {
    URL.revokeObjectURL(src);
    throw error;
  }
}

function decodeWithImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The browser could not decode this image.'));
    image.src = src;
  });
}

export function releaseBrowserImage(image: BrowserImage | null): void {
  if (!image) return;
  if (typeof ImageBitmap !== 'undefined' && image.source instanceof ImageBitmap) image.source.close();
  URL.revokeObjectURL(image.src);
}

export function extractRgbaPixels(
  image: BrowserImage,
  width: number,
  height: number,
  alignment: 'top-left' | 'center' | 'stretch',
): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas pixel access is unavailable in this browser.');

  if (alignment === 'stretch') {
    context.drawImage(image.source, 0, 0, width, height);
  } else {
    const x = alignment === 'center' ? Math.floor((width - image.width) / 2) : 0;
    const y = alignment === 'center' ? Math.floor((height - image.height) / 2) : 0;
    context.drawImage(image.source, x, y);
  }
  return context.getImageData(0, 0, width, height);
}

export function createHeatmapUrl(data: Uint8ClampedArray, width: number, height: number): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error('Canvas rendering is unavailable in this browser.'));
  const imageData = context.createImageData(width, height);
  imageData.data.set(data);
  context.putImageData(imageData, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) {
        reject(new Error('Could not render the image difference heatmap.'));
        return;
      }
      resolve(URL.createObjectURL(blob));
    }, 'image/png');
  });
}
