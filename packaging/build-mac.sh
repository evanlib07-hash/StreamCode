#!/bin/sh
# Package a universal macOS preview without embedding checkout paths.
set -eu
command -v uvx >/dev/null || { printf '%s\n' 'Install uv to build the macOS disk image.' >&2; exit 1; }
root=$(cd "$(dirname "$0")/.." && pwd)
output=${1:-"$root/install/Stream Code for macOS.dmg"}
case "$output" in /*) ;; *) output="$PWD/$output" ;; esac
stage=$(mktemp -d "${TMPDIR:-/tmp}/stream-code-macos.XXXXXX")
mounted=
cleanup() {
  if [ -n "$mounted" ]; then hdiutil detach "$mounted" >/dev/null || return; fi
  rm -rf "$stage"
}
trap cleanup EXIT
sh "$root/desktop/mac/build.sh" --portable "$stage/Stream Code.app"
swift "$root/packaging/mac-installer-background.swift" "$stage"
uvx --from 'dmgbuild==1.6.7' dmgbuild -s "$root/packaging/mac-installer-layout.py" \
  -D "app=$stage/Stream Code.app" -D "background=$stage/installer.png" \
  'Stream Code' "$stage/Stream Code.dmg"
hdiutil verify "$stage/Stream Code.dmg"
mkdir "$stage/verify"
hdiutil attach "$stage/Stream Code.dmg" -nobrowse -readonly -mountpoint "$stage/verify" >/dev/null
mounted="$stage/verify"
codesign --verify --strict "$mounted/Stream Code.app"
hdiutil detach "$mounted" >/dev/null
mounted=
mkdir -p "$(dirname "$output")"
mv "$stage/Stream Code.dmg" "$output"
printf 'Built %s\n' "$output"
