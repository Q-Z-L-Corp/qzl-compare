# QZL Compare UX Architecture Review

## Existing architecture

- Next.js App Router with `/text`, `/files`, `/folders`, public documentation, and feedback API routes.
- Text and file comparison are React page-level workflows.
- Folder comparison retains React state, tabs, and a virtualized folder tree.
- Text and file diffs use `computeLineDiff` and page/component state.
- Folder scanning uses `useFolderCompare` and `useDiff`.
- Browser file and directory access depends on the File System Access API.
- Text/file/folder routes currently duplicate desktop concepts: menu bars, workspaces, toolbars, and in some cases session/tab state.

## Feature classification

| Feature | Classification | Decision |
| --- | --- | --- |
| Text paste/edit workflow | KEEP | Core task; retain, with clear original/modified labels and contextual actions. |
| Text automatic diff | KEEP / IMPROVE | Preserve debounced comparison; improve labels and progress/result presentation. |
| File side-by-side diff | KEEP / IMPROVE | Core task; reduce menus and make file selection primary. |
| Folder recursive scan | KEEP | Preserve specialized capability and its existing comparison engine. |
| Folder tabs/workspaces | KEEP provisionally | Realistically useful for concurrent folder work, but remove global menu concepts and improve discoverability. |
| Text/File tabs | REMOVE | Text and file pages are focused single workflows; tabs add no demonstrated value. |
| Session menus | REMOVE | Replace with direct navigation and page-level reset actions. |
| Desktop edit/file/view/tools menus | REMOVE | Duplicate toolbar actions and increase cognitive load. |
| Homepage search | REMOVE | Three tools are more usable than a search mechanism for a small set of choices. |
| Recent tool chips | SIMPLIFY / REMOVE | Not a persistent comparison session; remove to keep the homepage immediate and static. |
| Keyboard shortcuts | KEEP | Preserve useful shortcuts and expose them in documentation rather than menus. |
| Comparison filters and advanced options | MOVE TO ADVANCED | Keep available but reduce permanent toolbar prominence. |
| Inline diff undo/redo | KEEP | Useful editing history for text and file workflows. |
| Feedback widget | KEEP | Useful support path, but keep secondary. |

## Implemented P0 direction

1. Replace desktop menu bars with modern route navigation and contextual controls.
2. Remove homepage search and recent-session discovery.
3. Use one clear heading and three primary entry cards.
4. Keep text and file workflows as standalone page-level state.
5. Retain folder tabs only because concurrent folder comparisons can justify a specialized workspace.
6. Preserve all comparison engines, keyboard shortcuts, filters, exports, and undo/redo behavior.

## Remaining P1/P2 work

- Simplify text/file empty and result layouts for mobile.
- Add drag-and-drop file/text import where browser APIs allow.
- Split large comparison calculations into workers where beneficial.
- Add focused tests for diff correctness and route metadata.
- Separate engine-facing structured inputs/outputs without changing UI behavior.

