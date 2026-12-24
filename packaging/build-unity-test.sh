#!/bin/sh
# Package the committed checkout and Unity test project for a Windows tester.
# Usage: sh packaging/build-unity-test.sh output.zip
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
output=${1:?Choose an output zip}
case "$output" in /*) ;; *) output="$PWD/$output" ;; esac
sdk="$root/node_modules/@anthropic-ai/claude-agent-sdk"
[ -f "$sdk/sdk.mjs" ] || { echo 'Run npm ci first.' >&2; exit 1; }
[ -z "$(git -C "$root" status --porcelain)" ] || { echo 'Commit your changes first.' >&2; exit 1; }
stage=$(mktemp -d "${TMPDIR:-/tmp}/stream-code-unity.XXXXXX")
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/kit" "$stage/kit/StreamCode"
git -C "$root" archive HEAD:packaging/unity-test | tar -xf - -C "$stage/kit"
git -C "$root" archive HEAD adapters engines public shared setup.mjs setup.ps1 studio.mjs package.json SETUP.md \
  'Start Stream Code.cmd' 'Stream Code Replay.html' | tar -xf - -C "$stage/kit/StreamCode"
# Claude chats need the Agent SDK, which has no native parts of its own.
# Bundling it means the tester never needs npm.
mkdir -p "$stage/kit/StreamCode/node_modules/@anthropic-ai"
cp -R "$sdk" "$stage/kit/StreamCode/node_modules/@anthropic-ai/"
git -C "$root" rev-parse HEAD > "$stage/kit/StreamCode/TEST-BUILD.txt"
# These are read by Windows itself.
for file in "$stage/kit"/*.cmd "$stage/kit/StreamCode"/*.cmd "$stage/kit/WINDOWS-TEST.txt"; do
  perl -pi -e 's/\r?\n/\r\n/' "$file"
done
rm -f "$output"
(cd "$stage/kit" && zip -qrX "$output" .)
echo "Built $output"
