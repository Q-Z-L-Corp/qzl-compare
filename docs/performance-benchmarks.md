# Comparison Performance Benchmarks

No repository benchmark fixture existed at the initial audit. Engine performance should be measured with repeatable local fixtures rather than inferred from implementation complexity.

Planned fixtures:

- 100-line text
- 10,000-line text
- 1 MB source file
- 20 MB text ceiling
- representative JSON documents
- 1,000-file folder trees
- binary files

Metrics:

- wall-clock execution time
- peak memory
- throughput
- cancellation latency
- worker fallback behavior

These measurements will be recorded when test fixtures and benchmark commands are added. Results should not be estimated or presented as measured without data.
