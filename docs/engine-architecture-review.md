# Comparison Engine Architecture Review

## Current architecture

- Text line and character comparison is implemented in `services/diffEngine/myersDiff.ts` using the `diff` package's Myers-based array and word diff operations.
- `lib/diff.ts` is a backward-compatible re-export.
- `lib/useDiffWorker.ts` contains a separate inline worker implementation that can drift from the maintained engine.
- Text and file pages call engine functions directly and keep UI-specific counts and operations in React state.
- `lib/fsUtils.ts` provides browser binary sampling, directory enumeration, filter matching, and text equality for folder entries.
- `hooks/useFolderCompare.ts` adds recursive expansion and folder scanning orchestration.
- `types/index.ts` defines presentation-oriented `DiffOp` values, but there is no stable canonical comparison contract.

## Weaknesses

1. **Two implementations can drift.** The worker source duplicates line diff and uses a positional fallback instead of the maintained `diff` package implementation.
2. **No stable result contract.** The UI receives arrays of diff operations without comparison IDs, status, warnings, algorithms, or versioning.
3. **Binary handling is implicit.** Folder comparison treats equal-sized binary files above the limit or binary samples as identical, and file comparison does not consistently classify unsupported or unreadable content.
4. **Text normalization is incomplete.** CRLF/LF handling depends on an option; Unicode normalization and word/move detection are absent.
5. **Folder comparison is metadata-light.** It compares size, timestamps, text content, and binary heuristics, but does not maintain hashes or rename/move detection.
6. **No cancellation or progress contract.** Large operations can continue after a route is left or inputs change.
7. **No test suite or benchmark baseline.** Improvements cannot be proven or protected from regressions.
8. **Structured formats are treated as plain text.** JSON, YAML, XML, and CSV need format-aware structured differences.

## Recommended build-versus-reuse decisions

- **Reuse:** Keep the maintained Myers implementation for general text line diffs.
- **Replace the worker copy:** Expose the real engine to workers or generate a worker bundle from the maintained module.
- **Add:** A canonical result model, text and structured adapters, file type classification, and result summary generation.
- **Add incrementally:** JSON structural comparison first; YAML/XML/CSV only after stable parser and test decisions.
- **Defer:** Remote AI, MCP server, REST API, and semantic diff providers until canonical deterministic results are stable.
- **Defer:** Move/rename detection until folder file hashing and stable identity rules exist.

## Migration strategy

1. Add typed canonical result types and pure adapters without removing existing `DiffOp`.
2. Add JSON structural comparison and exact unit tests.
3. Add file type/encoding classification and explicit read warnings.
4. Add hash metadata caching and cancellation to folder scans.
5. Replace the duplicated worker implementation with a maintained worker entry point.
6. Gradually expose canonical results to UI pages while preserving existing rendering.

