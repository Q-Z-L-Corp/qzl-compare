# Engine UI Integration

## Integrated

- Text comparison continues to use the maintained line-diff engine, adapted into canonical text results for summaries and counts.
- JSON comparison will run through `compareJson` and render property-oriented differences rather than ordinary line diff.
- File opening uses file type and binary-content detection before treating content as text.

## Canonical result boundary

React components should receive structured differences or UI-adapted view models. They must not recalculate canonical comparison semantics. `DiffOp` remains a compatibility view model for the existing inline editor.

## Remaining UI limitations

- Folder results are specialized and remain based on `FolderTreeNode` while later canonical folder adapters are introduced.
- AI controls are intentionally absent.
- MCP and REST interfaces are intentionally absent.
- Large text and folder operations are not yet fully worker/cancellation-driven.
