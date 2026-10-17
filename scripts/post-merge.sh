#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Reconcile the installed packages with the merged lockfile without changing it.
npm ci --include=dev --no-audit --no-fund
npm run typecheck
npm test
npm run build
