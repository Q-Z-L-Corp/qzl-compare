# Content Detection Architecture

## Flow

`detectContentType` inspects each input independently. It considers image MIME types and extensions, content signatures/patterns, parser validation for structured data, code syntax cues, source-file extensions, and a plain-text fallback. `detectContentPair` returns both results, including the detection source, confidence, validation status, and parser error.

The confidence value is a heuristic score, not a statistical probability. Clear JSON/XML structure and supported image MIME types receive stronger scores than ambiguous text heuristics. A filename extension is a hint: valid structured content can override a misleading extension. Invalid structured content with a matching extension remains identified as that format but is marked invalid, allowing automatic strategy selection to fall back to text and explain why.

For browser files, `detectFileSignature` checks common raster-image, SVG, PDF, and ZIP signatures; `detectBinaryContent` samples bytes; and `decodeTextFile` uses fatal UTF-8 decoding with UTF-16 BOM support. File Compare does not render detected images or binary bytes as text. It directs images to the Image Compare workspace.

## Supported classifications

- Structured: JSON, YAML, XML, CSV/TSV, TOML.
- Parser-backed code: JavaScript, TypeScript.
- Detected with text-diff fallback: Python, Java, C#, Go, Rust, PHP, C/C++, SQL.
- Media: supported image MIME types, file extensions, and recognized image signatures.
- Other ordinary content: plain text fallback.
- Binary/unknown: explicit unsupported result in the file workflow.

Content heuristics are intentionally conservative but cannot resolve every ambiguous extensionless document. Users can select a strategy manually. Parser validation and actual strategy execution remain the final authority; syntax highlighting is not used as a substitute for format support.

## Safety and performance

Structured parsing runs locally. Text input is not uploaded. The File Compare workflow caps readable files at 20 MiB and rejects invalid text encodings rather than silently replacing bytes. The shared engine caps each comparison pair at 4 million combined JavaScript characters; larger content is shown as unsupported rather than parsed synchronously. The browser image workspace separately caps files and decoded comparison dimensions. Current parsing and AST operations run on the main thread; image pixel loops yield between chunks but are not Web Worker based.
