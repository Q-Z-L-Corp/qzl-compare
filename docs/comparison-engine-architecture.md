# Comparison Engine Architecture

## Module boundaries

- `services/diffEngine/myersDiff.ts`: maintained text line and word diff implementation.
- `services/diffEngine/canonicalResult.ts`: canonical text-result adapter.
- `services/diffEngine/contentDetection.ts`: shared, per-input content detection and parser validation.
- `services/diffEngine/strategyRegistry.ts`: framework-independent strategy metadata and comparison implementations.
- `services/diffEngine/structuredComparison.ts`: JSON, YAML, XML, CSV/TSV, and TOML structural comparisons.
- `services/diffEngine/codeComparison.ts`: TypeScript-parser-backed JavaScript and TypeScript syntax comparison.
- `services/diffEngine/imageComparison.ts`: RGBA pixel diff and image canonical-result adapter.
- `services/diffEngine/fileType.ts`: file-kind, signature, encoding, and binary detection.
- `lib/diff.ts`: backward-compatible exports for existing UI imports.
- Folder and browser file adapters: remain in `lib/fsUtils.ts` and hooks until cancellation and hash caching are introduced.

## Data flow

Input acquisition -> shared detection -> strategy selection and validation -> deterministic comparison -> canonical result -> UI rendering/export.

The canonical result does not require React or browser types. It can be consumed by future REST, CLI, and agent adapters.

## Compatibility

Existing `DiffOp` and component rendering remain supported. Text and File Compare use the same content engine. Browser image decoding and canvas adapters remain outside the comparison algorithms; Folder Compare continues using its filesystem adapter and does not upload content.

