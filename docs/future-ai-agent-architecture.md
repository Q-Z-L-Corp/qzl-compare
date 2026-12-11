# Future AI and Agent Architecture

## Current boundary

The comparison UI should remain independent of remote AI services. File, text, and folder calculations currently use browser-local logic and must continue working without network access.

## Recommended future boundaries

- `UI`: React routes, inputs, result presentation, and accessibility.
- `Comparison engine`: text/file/folder functions with structured inputs and outputs.
- `Input processing`: browser file handles, encodings, and folder enumeration.
- `Difference calculation`: line, character, folder, and filter algorithms.
- `Result formatting`: counts, summaries, navigation targets, and exports.
- `Export`: plain text, patch, and future report formats.

## Potential future capabilities

- `compare_text`
- `compare_files`
- `compare_folders`
- `get_diff_summary`
- `export_diff`

These names describe future callable interfaces, not existing public APIs.

## Privacy requirements

- No file contents, filenames, or entered text should be transmitted implicitly.
- AI features must require explicit opt-in.
- Before remote processing, the interface must clearly describe what is sent and to which service.
- The browser-local comparison engine must remain the default.
- Agent interfaces must return structured results without exposing browser-only file handles or sensitive data.

