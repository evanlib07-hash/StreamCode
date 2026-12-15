#!/bin/sh
# Package a universal macOS preview without embedding checkout paths.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
output=${1:-"$root/install/Stream Code for macOS.dmg"}
case "$output" in /*) ;; *) output="$PWD/$output" ;; esac
stage=$(mktemp -d "${TMPDIR:-/tmp}/stream-code-macos.XXXXXX")
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/image"
sh "$root/desktop/mac/build.sh" --portable "$stage/image/Stream Code.app"
ln -s /Applications "$stage/image/Applications"
hdiutil create -volname "Stream Code" -srcfolder "$stage/image" -format UDZO "$stage/Stream Code.dmg"
hdiutil verify "$stage/Stream Code.dmg"
mkdir -p "$(dirname "$output")"
mv "$stage/Stream Code.dmg" "$output"
printf 'Built %s\n' "$output"
