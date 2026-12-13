#!/usr/bin/env bash
# Fails if a secret key is committed. Publishable keys (pk_) are public and allowed.
set -euo pipefail
pattern='(sk|rk)_(live|test)_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{16,}|sk-proj-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}|cfat_[A-Za-z0-9]{30,}'
if git grep -nIE "$pattern" -- . ':!scripts/check-secrets.sh' ':!.claude/skills' | cut -c1-80; then
  echo "A secret key is in the repository. Remove it and rotate the key." >&2
  exit 1
fi
echo "No secret keys found."
