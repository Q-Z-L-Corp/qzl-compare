# File Compare UX Refinement

## Before

The empty state showed two ambiguous open buttons, left and right file path fields, and did not provide a drag-and-drop workflow. A successful first-file load was not shown as a preview, and the empty state remained the primary interface until both files had been selected.

## After

- Original and Modified are independent, clearly labeled drop zones.
- Each zone supports browser file selection, replacement, removal, drag and drop, and independent loading states.
- Dropping files anywhere in the comparison workspace assigns the first file to Original and the second to Modified.
- Dropping two files on one zone assigns the first to that zone and the second to the opposite zone.
- More than two files are explained and the additional files are ignored.
- Loaded text files immediately show filename, size, type, success state, and content preview.
- Automatic comparison starts when both sides are successfully loaded.
- Binary, unsupported, oversized, and read-failed files receive explicit error states and are never rendered as text.

## Keyboard shortcuts

Verified from the registered page handler:

- `F7`: previous difference section.
- `F8`: next difference section.
- `Ctrl/Cmd + Home`: first difference.
- `Ctrl/Cmd + End`: last difference.
- `?`: open the shortcuts dialog.
- `Esc`: close the shortcuts dialog.
- Inline editor `Alt + Left/Right`, undo, and redo retain their existing editor behavior.

Browser-reserved copy shortcuts and Ctrl+1/Ctrl+2 open-tab behavior are not used.

## Known browser limitations

- Directory and `showOpenFilePicker` support varies by browser.
- Native `<input type="file">` remains available for browsing in all supported browsers.
- Drag and drop of local files depends on browser support and page permissions.
- Files over 20 MB are refused to avoid freezing the browser.
- Binary and unknown file formats are detected and blocked from text rendering.

## Verification

- Vitest: 15 tests passing, including file-drop assignment in both zones and ignored-file handling.
- Production build: passing.
- ESLint: no errors; 15 existing warnings remain elsewhere in the repository.
- Browser smoke test: empty state, single Original file preview, second Modified file selection, automatic 2-difference comparison, keyboard shortcuts dialog, and Escape close were verified with Playwright.
- After-state screenshot: saved in session artifacts.

