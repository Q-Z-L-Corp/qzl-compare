# Structured Comparison Support

Text Compare and File Compare use the same content detection and comparison engine. Automatic structural comparison is selected only when both inputs are the same detected format and parse successfully. A strategy selector permits manual overrides; Raw text diff remains available from each specialized result view.

## Implemented formats

- **JSON:** Added/removed properties, changed values, nested object paths, type changes, array element changes, and optional order-insensitive array matching. Paths use JSON-path notation.
- **YAML:** Nested mappings, additions/removals, value and type changes, and sequence changes. Duplicate keys and invalid YAML surface parser errors. Sequences are positional by default.
- **XML:** Elements, attributes, text, and nested structures are compared. Qualified names and namespaces are retained. The XML parser trims values; formatting-only inter-element whitespace can also be ignored. Comments and processing instructions are not compared. Repeated children use 1-based positions in paths.
- **CSV/TSV:** Header names/order, added or removed columns, row additions/removals, and changed cells are reported. CSV and tab delimiters are auto-detected. Rows compare by position by default; exact row-order-insensitive matching and optional unique key-column matching are available in the results view.
- **TOML:** Tables, nested keys, arrays, additions/removals, type changes, and value changes use dotted paths. Parse failures are reported.

Each result lists the selected strategy, difference count, parser errors, warnings, and known limitations. Specialized differences can be navigated with Previous/Next controls. Raw source remains editable, and changing either input recalculates the result.

## Fallback behavior

Automatic detection falls back to line diff when either document is invalid or formats differ. The result/status explains why. Choosing a structured strategy manually is useful for ambiguous, extensionless text but reports invalid content instead of silently treating it as valid structure.
