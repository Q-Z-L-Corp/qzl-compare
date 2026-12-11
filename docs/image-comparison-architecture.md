# Image Comparison Architecture

Image Compare is a dedicated local browser workflow at `/images`. It supports PNG, JPEG, WebP, static-frame GIF comparison, and SVG sanitized with DOMPurify before browser decoding. Invalid or unsupported images produce visible side-specific errors. Selecting one image displays it immediately; each side can be replaced or removed, and two files can be dropped into the workspace.

## Modes and calculations

- **Side by side:** Shows each decoded image independently.
- **Overlay:** Layers Original and Modified and lets the user adjust Modified opacity.
- **Heatmap:** Compares RGBA pixels and highlights pixels outside the configured per-channel tolerance.
- **Wipe:** Clips one image against the other with an adjustable divider.

When dimensions differ, comparison uses the largest width and height. The user can pad at top-left, pad/align at center, or scale both images to fit. The result includes changed-pixel count, percent of aligned canvas, and a bounding rectangle. Pixel differences may be caused by JPEG compression, color management, or browser decoding and are not necessarily meaningful visual changes.

Image dimensions, format, and file size are shown. Browser APIs do not expose EXIF and color-profile metadata consistently; canvas pixels are browser-normalized (typically to sRGB), so the tool does not claim metadata equality.

## Limits and resource handling

Files are limited to 30 MiB and aligned canvases to 4 million pixels. Pixel loops yield in 200,000-pixel chunks to keep the UI responsive, but this is not a Web Worker; canvas decoding, pixel extraction, and heatmap rendering still consume browser memory and main-thread resources. Replaced/unmounted images and temporary object URLs are released. Fully transparent pixels compare by alpha-premultiplied color, so hidden RGB values under zero alpha do not count as visual differences. GIFs are compared as the browser-decoded still frame, not frame-by-frame animation.

SVG rendering uses a restrictive sanitized SVG profile with script, style, embedded documents, and link attributes forbidden. Image data is not uploaded by the app.
