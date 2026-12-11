# Folder Compare UX Refinement

## Before

Folder Compare displayed a permanent `📁 Folder Compare` tab even though there was only one root workspace. Two read-only path fields and empty left/right split panels dominated the page.

## After

- The root Folder Compare tab bar is hidden when no nested tabs are open.
- Original and Modified folders are clear, replaceable selection cards.
- Folder browsing remains primary and avoids desktop-style open buttons.
- Folder cards show loaded and replace/remove states.
- Chromium drag data with a directory handle can populate the corresponding side.
- Nested folder/file tabs remain available when users open them from the tree.
- Status filters, search, files-only mode, and advanced filters remain secondary.

## Known browser limits

- `showDirectoryPicker` is strongest in Chromium browsers.
- Firefox and Safari may not support directory selection APIs.
- Dragging folders may expose a directory handle only in browsers that implement `getAsFileSystemHandle`.

## Verification

- Vitest: folder tab visibility is covered by 17 passing tests.
- Production build: passing.
- Browser smoke test: `/folders` showed no root Folder Compare tab and rendered two clear Original/Modified folder cards.
- After-state screenshot: saved in session artifacts.
