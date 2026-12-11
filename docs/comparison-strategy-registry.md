# Comparison Strategy Registry

The pure registry in `services/diffEngine/strategyRegistry.ts` describes available strategies independently from React. Each entry declares supported formats, detection guidance, validation, comparison implementation, the canonical result contract, capabilities, and limitations. `compareContent` selects a strategy from the independently detected input types, or accepts an explicit manual override.

| Strategy | Selection | Implementation |
| --- | --- | --- |
| Text line diff | Plain text, different formats, invalid structured fallback, or manual selection | Existing Myers-based line diff |
| JSON structural | Both inputs validate as JSON or user override | Parsed-value tree comparison with JSON paths |
| YAML structural | Both inputs validate as YAML or user override | YAML parser plus structural comparison |
| XML structural | Both inputs validate as XML or user override | XML parser plus qualified-name and attribute comparison |
| CSV / TSV | Tabular detection or user override | Delimiter-aware records, headers, cells, row order/key options |
| TOML structural | Both inputs validate as TOML or user override | TOML parser plus structural comparison |
| JavaScript syntax structure | Both inputs detected as JavaScript or user override | TypeScript compiler parser, JavaScript grammar |
| TypeScript syntax structure | Both inputs detected as TypeScript or user override | TypeScript compiler parser |
| Image pixel comparison | Image detection | Dedicated browser Image Compare workflow; decoded-pixel results normalize to the canonical result model |

When two detected formats differ, automatic selection uses plain text diff and includes a warning. A malformed structured document with an extension hint also falls back to text in automatic mode; a user override reports the parser error instead. Binary inputs are never passed to ordinary text diff by File Compare. Inputs above 4 million combined characters are marked unsupported until a worker-backed large-input path is available.

`CanonicalComparisonResult` is versioned and carries detected types, confidence, strategy, status, summaries, differences, warnings, errors, capabilities, limitations, and metadata. The shape has no React dependency and remains suitable for future API adapters.
