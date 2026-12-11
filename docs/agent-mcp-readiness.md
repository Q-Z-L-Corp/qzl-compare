# Agent and MCP Readiness

The engine foundation is independent of React and browser UI state, and canonical result types can support future agent operations.

Potential operations:

- `compare_text`
- `compare_files`
- `compare_folders`
- `compare_json`
- `compare_csv`
- `get_diff_summary`
- `get_diff_details`
- `export_diff`

MCP or REST adapters require explicit input/output schemas, path authorization, size limits, timeout and cancellation behavior, safe serialization, and output redaction. No MCP server or unrestricted filesystem interface is implemented.

