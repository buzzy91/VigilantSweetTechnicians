---
name: Publishing runtime boundary
description: Why deployment packaging and the exact production startup need separate verification.
---

Keep source-control exclusions separate from publishing exclusions. Runtime dependencies and built browser assets must reach the serving stage even when they do not belong in Git. Production startup should serve the build output rather than rerun the client build.

**Why:** A publish build succeeded, but startup repeatedly exited because a lifecycle hook invoked an unavailable build executable. Earlier smoke tests ran directly from the complete workspace, which concealed the publishing exclusions and skipped that lifecycle hook.

**How to apply:** When changing build commands, startup commands, or publishing exclusions, verify the exact production command and the files included for serving. A workspace build or a direct-server smoke test alone does not establish that the published bundle can start.
