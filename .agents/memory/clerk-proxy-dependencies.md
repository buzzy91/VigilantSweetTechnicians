---
name: Clerk proxy dependency choice
description: Why the Clerk proxy intentionally differs from the standard middleware template.
---

Use a proxy without glob-matching dependencies for the fixed Clerk mount path.

**Why:** The standard Clerk proxy wrapper pulled in a high-severity braces stack-exhaustion vulnerability with no patched release available at remediation time. This app does not need glob matching.

**How to apply:** When refreshing the Clerk middleware from a template, preserve the dependency choice unless the replacement dependency tree is verified safe. Preserve raw request streaming, Clerk headers, and response framing.
