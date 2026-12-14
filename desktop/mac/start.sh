#!/bin/sh
# Starts the local Larp Code server (or reuses it) and prints its address as the last line.
# build.sh fills in REPO and the PATH that has Node.
export PATH="__PATH__"
REPO="__REPO__"
LOG="$HOME/Library/Logs/Larp Code.log"
cd "$REPO" || exit 1
OUT=$(sh setup.sh --no-open 2>&1); echo "$OUT" >> "$LOG"
URL=$(printf '%s\n' "$OUT" | sed -n 's/.* at \(http:[^ ]*\).*/\1/p' | tail -n 1)
[ -n "$URL" ] || exit 1
# Serve the Playground game on 5173 if it exists and nothing answers there yet.
GAME="$REPO/Projects/Playground"
if [ -d "$GAME" ] && ! curl -s -o /dev/null --max-time 1 http://127.0.0.1:5173/; then
  nohup /usr/bin/python3 -m http.server 5173 --bind 127.0.0.1 --directory "$GAME" >>"$LOG" 2>&1 &
fi
echo "$URL"
