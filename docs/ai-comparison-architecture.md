# AI Comparison Architecture

AI is an optional analysis layer over canonical deterministic results.

Providers must implement a provider-independent interface and receive only relevant structured findings and explicitly authorized source context. AI output must reference actual difference IDs, paths, or line numbers and must distinguish probabilistic analysis from deterministic engine findings.

No remote AI provider is currently implemented. The traditional comparison engine remains the complete default implementation.

Remote AI processing must require explicit consent and disclose source context before transmission. File contents and filenames must never be sent implicitly.

