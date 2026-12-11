import type { Metadata } from 'next';
import ImageCompareWorkspace from '@/components/ImageCompareWorkspace';

export const metadata: Metadata = {
  title: 'Image Compare',
  description: 'Compare PNG, JPEG, WebP, static GIF frames, and sanitized SVGs with local side-by-side, overlay, wipe, and pixel heatmap tools.',
  alternates: { canonical: 'https://compare.qz-l.com/images' },
};

export default function ImageComparePage() {
  return <ImageCompareWorkspace />;
}
