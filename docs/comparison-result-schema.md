# Canonical Comparison Result Schema

The canonical contract is versioned at `schemaVersion: 1`.

Core fields:

- `comparisonId`: deterministic identifier for equivalent text or JSON inputs.
- `comparisonType`: `text`, `file`, `folder`, or `json`.
- `algorithm`: engine algorithm identifier.
- `options`: normalized comparison options.
- `status`: `identical`, `different`, `unsupported`, or `error`.
- `summary`: counts and overall equality.
- `differences`: stable, machine-readable findings.
- `warnings`: recoverable limitations.
- `errors`: blocking comparison failures.
- `metadata`: non-sensitive execution and input metadata.

Differences contain stable IDs, type, optional logical path or line numbers, and original/modified values.

The result contract must not include full source files in every difference. Future version changes require migration and compatibility documentation.

