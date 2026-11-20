#!/usr/bin/env bash
# Push every variable from .env.local to Vercel's "production" environment.
#
# Usage:
#   1. Run `vercel login` once (if not already)
#   2. Run `vercel link` once (if not already — pairs this folder to a Vercel project)
#   3. ./scripts/push-env-to-vercel.sh                   # production (default)
#      ./scripts/push-env-to-vercel.sh preview           # preview env
#      ./scripts/push-env-to-vercel.sh development       # dev env
#
# Skips lines that are blank or start with #.
# If a key already exists in Vercel, this will add it again (Vercel treats
# multiple values as valid; delete old ones via `vercel env rm` if needed).

set -euo pipefail

TARGET="${1:-production}"
ENV_FILE="$(cd "$(dirname "$0")/.." && pwd)/.env.local"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "✗ .env.local not found at $ENV_FILE"
  exit 1
fi

echo "→ Pushing env from $ENV_FILE to Vercel [$TARGET]"
echo ""

count=0
while IFS= read -r line || [[ -n "$line" ]]; do
  # skip blanks and comments
  [[ -z "${line// }" ]] && continue
  [[ "$line" =~ ^[[:space:]]*# ]] && continue

  # split on first = only (so values can contain = safely)
  if [[ "$line" == *=* ]]; then
    key="${line%%=*}"
    value="${line#*=}"
  else
    continue
  fi

  # trim surrounding quotes from value
  value="${value%\"}"
  value="${value#\"}"
  value="${value%\'}"
  value="${value#\'}"

  # trim whitespace from key
  key="${key//[[:space:]]/}"

  if [[ -z "$key" ]]; then
    continue
  fi

  echo "  + $key"
  # pipe value as stdin so it doesn't appear in shell history
  printf "%s" "$value" | vercel env add "$key" "$TARGET" > /dev/null
  count=$((count + 1))
done < "$ENV_FILE"

echo ""
echo "✓ Pushed $count vars to [$TARGET]"
echo ""
echo "Next: trigger a deploy to pick them up"
echo "  vercel --prod"
