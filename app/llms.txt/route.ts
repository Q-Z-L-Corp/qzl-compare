import { NextResponse } from 'next/server';

export function GET() {
  const content = `# QZL Compare

QZL Compare is a free browser-based text, file, folder, and image comparison tool.

## Public pages
- https://compare.qz-l.com/
- https://compare.qz-l.com/text
- https://compare.qz-l.com/files
- https://compare.qz-l.com/folders
- https://compare.qz-l.com/images
- https://compare.qz-l.com/docs
- https://compare.qz-l.com/privacy

## Capabilities
- Compare pasted text with real-time line and inline differences.
- Automatically compare JSON, YAML, XML, CSV/TSV, TOML, JavaScript, and TypeScript in text and file workspaces.
- Compare text-readable files selected or dropped through browser APIs.
- Compare two folders recursively and identify identical, modified, added, and removed files.
- Compare PNG, JPEG, WebP, static GIF frames, and sanitized SVGs with side-by-side, overlay, wipe, and pixel heatmap views.

## Privacy
Comparison processing is performed in the user's browser. QZL Compare does not upload comparison file contents or entered text to an application server.

## Limitations
Folder selection and some file operations require browser APIs not available in every browser. JavaScript and TypeScript comparison is syntax-aware, not semantic. GIF comparison uses one decoded frame. Image pixel comparison has browser memory and canvas limits.
`;

  return new NextResponse(content, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
