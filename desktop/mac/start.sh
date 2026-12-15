#!/bin/sh
# Starts the local Larp Code server (or reuses it) and prints its address as the last line.
set -eu
umask 077
HERE=$(cd "$(dirname "$0")" && pwd)
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
if [ -d "$HERE/runtime" ]; then
  REPO="$HERE/runtime"
  export LARP_PROJECTS_DIR="$HOME/.local/share/Larp Code/Projects"
  mkdir -p "$LARP_PROJECTS_DIR"
else
  REPO=$(cat "$HERE/checkout")
  NODE=$(cat "$HERE/node-path")
  if [ -n "$NODE" ] && [ -x "$NODE" ]; then export PATH="$(dirname "$NODE"):$PATH"; fi
fi
LOG="$HOME/Library/Logs/Larp Code.log"
mkdir -p "$(dirname "$LOG")"
cd "$REPO" 2>> "$LOG"
OUT=$(sh setup.sh --no-open 2>&1) || { printf '%s\n' "$OUT" >> "$LOG"; exit 1; }
printf '%s\n' "$OUT" >> "$LOG"
URL=$(printf '%s\n' "$OUT" | sed -n 's/^.* at \(http:\/\/127\.0\.0\.1:[0-9][0-9]*\/\)$/\1/p' | tail -n 1)
[ -n "$URL" ] || exit 1
# The agent starts its exact project folder through preview_start when ready.
printf '%s\n' "$URL"
