# Code-Aware Comparison

JavaScript and TypeScript comparison uses the TypeScript compiler parser to produce syntax trees. It reports added/removed/modified named functions, function signature changes, parameter additions/removals, class additions/removals/modifications, method additions/removals/modifications, import changes, and parser diagnostics with source lines. The result view preserves the original and modified source and offers a switch to the traditional line diff.

This is **syntax structure comparison**, not semantic or runtime analysis. It does not type-check projects, resolve symbols across files, understand behavior equivalence, or identify semantic changes that leave the captured declaration summaries unchanged. Imports are reported as a grouped change, and overloaded same-name declarations are not independently modeled. Changes to a class may produce both method-level and class-level entries. Named variables, type/interface/enum declarations, and other top-level statements are also surfaced as generic syntax additions, removals, or changes.

Python, Java, C#, Go, Rust, PHP, C/C++, and SQL can be detected from common extensions or syntax cues; they deliberately use ordinary text diff. No AST comparison is advertised for those languages. Unsupported or ambiguous source can always use the Text line diff override.
