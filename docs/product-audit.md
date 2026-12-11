# QZL Compare Product Audit

## Feature inventory

| Area | Classification | Findings |
| --- | --- | --- |
| Text comparison | KEEP / IMPROVE | Real-time line and character diff, editing, filters, options, file import/export. Debounced calculation runs on the main thread and can slow for large inputs. |
| File comparison | KEEP / IMPROVE | Side-by-side text-file diff and sync controls work through the File System Access API. It reads selected files locally, but binary files are not reliably supported. |
| Folder comparison | KEEP / IMPROVE | Recursive directory scanning reports identical, added, removed, and modified files. Filtering, sorting, tabs, nested comparisons, and copy controls exist. Browser support and permission errors remain important limitations. |
| Homepage | IMPROVE | Tool discovery is clear, but it has too little crawlable product explanation and a fixed-height layout that is not ideal on mobile. |
| Feedback | KEEP / FIX | Feedback is sent to a configured GitHub issue endpoint. Disclosure must accurately explain that report text and optional email leave the browser. |
| Analytics | IMPROVE | GA4 was added with the shared QZL Measurement ID. Initialization must remain duplicate-free and must not send comparison content. |
| Metadata | IMPROVE | Route metadata exists, but page metadata, structured data, robots rules, and social fields are incomplete. |
| Documentation/trust | FIX | There was no public privacy, terms, about, or capability documentation page. |
| Tests and CI | FIX | No test or spec files and no repository workflow were found. Core diff and file/folder flows need focused automated coverage. |

## Priority findings

1. **Add factual public trust and capability content.** The actual implementation is browser-local, while third-party analytics and feedback submit data to external services.
2. **Improve crawlability and landing-page value.** The homepage and tool routes need accurate explanatory content, complete metadata, structured data, and stronger internal navigation.
3. **Document browser/API limits.** Folder and file operations depend on Chromium's File System Access API and cannot work identically in every browser.
4. **Protect privacy in analytics.** Track tool actions only; never send entered text, filenames, file paths, or comparison output.
5. **Move expensive text and file diff work off the main thread.** Large comparisons can block the UI despite the existing worker utility.
6. **Improve mobile behavior.** Tool workspaces are desktop-first and need a usable narrow-screen layout rather than compressed two-column output.
7. **Establish verification.** Add tests for diff correctness, filtering, file formats, and route metadata before future UI expansion.

## Recommended implementation sequence

1. Publish accurate privacy, terms, about, and documentation pages.
2. Improve root and tool metadata, structured data, sitemap, robots, and llms discovery.
3. Add privacy-safe GA4 events for tool and result actions.
4. Remove unsupported third-party ad scripts until an explicit monetization phase.
5. Add focused tests for text diff and folder classification.

