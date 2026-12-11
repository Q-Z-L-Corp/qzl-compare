# UX Redesign Decisions

## Removed

- Text and file desktop-style menu bars.
- Desktop-style Session, Edit, File, View, and Tools menu concepts.
- Homepage search for only three tools.
- Recent comparison/session shortcuts from the homepage.
- Desktop-style “Close Tab” actions from text and file navigation.

## Simplified

- Global navigation now consists of comparison destinations and Documentation.
- Homepage copy immediately explains the product and primary action.
- Comparison-specific actions remain in each workflow's contextual toolbar.
- Folder tabs remain local to Folder Compare instead of representing a global session system.

## Redesigned

- Homepage: clean, static tool chooser with Text, Files, and Folders as equal entry points.
- Workspace header: lightweight route navigation with a breadcrumb-style page title.
- Text/file pages: focused single-purpose workflows, no shared tab/session state.
- Public pages: consistent links for Help, Privacy, and Terms.

## Preserved

- Text editing and automatic diff behavior.
- File side-by-side and inline diff behavior.
- Folder recursive comparison, filtering, sorting, and tabs.
- Local processing model.
- Existing keyboard shortcuts.
- Undo/redo, copy/swap, clear, export, and view-mode capabilities.

## Future work

- Responsive text/file side-by-side alternatives.
- Drag-and-drop import.
- Mobile result navigation.
- Worker-based large-file and large-text processing.
- Test coverage for comparison engines and route metadata.

