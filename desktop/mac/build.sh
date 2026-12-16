#!/bin/sh
# Builds ~/Applications/Stream Code.app: a native WebKit window around the local server.
# Usage: sh desktop/mac/build.sh [--portable] [output.app]
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../.." && pwd)
portable=false
if [ "${1:-}" = --portable ]; then
  portable=true
  shift
fi
APP=${1:-"$HOME/Applications/Stream Code.app"}
case "$APP" in *.app) ;; *) echo "Choose an output ending in .app" >&2; exit 1 ;; esac
if [ -L "$APP" ] || { [ -e "$APP" ] && [ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP/Contents/Info.plist" 2>/dev/null || true)" != local.streamcode.app ]; }; then
  echo "Choose a separate output path for Stream Code. Refusing to replace $APP" >&2
  exit 1
fi
mkdir -p "$(dirname "$APP")"
TMP=$(mktemp -d "$(dirname "$APP")/.streamcode-build.XXXXXX")
trap 'rm -rf "$TMP/Stream Code.app"; rmdir "$TMP" 2>/dev/null || true' EXIT
BUNDLE="$TMP/Stream Code.app"
mkdir -p "$BUNDLE/Contents/MacOS" "$BUNDLE/Contents/Resources"
compile() {
  xcrun swiftc -target "$1-apple-macosx13.0" -O -o "$2" "$HERE/StreamCode.swift" -framework Cocoa -framework WebKit
}
# Store the paths as data. Finder launches without the user's shell PATH.
cp "$HERE/start.sh" "$BUNDLE/Contents/Resources/"
if [ "$portable" = true ]; then
  compile arm64 "$TMP/arm64"
  compile x86_64 "$TMP/x86_64"
  xcrun lipo -create "$TMP/arm64" "$TMP/x86_64" -output "$BUNDLE/Contents/MacOS/StreamCode"
  rm "$TMP/arm64" "$TMP/x86_64"
  runtime="$BUNDLE/Contents/Resources/runtime"
  mkdir "$runtime"
  git -C "$REPO" ls-files -- adapters public shared setup.sh setup.mjs studio.mjs package.json |
    while IFS= read -r file; do
      mkdir -p "$runtime/$(dirname "$file")"
      cp "$REPO/$file" "$runtime/$file"
    done
  deps="$REPO/node_modules"
  if [ ! -f "$deps/node-pty/prebuilds/darwin-arm64/pty.node" ] || [ ! -f "$deps/node-pty/prebuilds/darwin-x64/pty.node" ] ||
     [ ! -f "$deps/@xterm/xterm/lib/xterm.mjs" ] || [ ! -f "$deps/@xterm/addon-fit/lib/addon-fit.mjs" ]; then
    echo "Run npm ci before building the macOS disk image." >&2
    exit 1
  fi
  modules="$runtime/node_modules"
  mkdir -p "$modules/node-pty/prebuilds" "$modules/@xterm/xterm/lib" "$modules/@xterm/xterm/css" "$modules/@xterm/addon-fit/lib"
  cp -R "$deps/node-pty/lib" "$deps/node-pty/package.json" "$deps/node-pty/LICENSE" "$modules/node-pty/"
  cp -R "$deps/node-pty/prebuilds/darwin-arm64" "$deps/node-pty/prebuilds/darwin-x64" "$modules/node-pty/prebuilds/"
  cp "$deps/@xterm/xterm/lib/xterm.mjs" "$modules/@xterm/xterm/lib/"
  cp "$deps/@xterm/xterm/css/xterm.css" "$modules/@xterm/xterm/css/"
  cp "$deps/@xterm/xterm/LICENSE" "$modules/@xterm/xterm/"
  cp "$deps/@xterm/addon-fit/lib/addon-fit.mjs" "$modules/@xterm/addon-fit/lib/"
  cp "$deps/@xterm/addon-fit/LICENSE" "$modules/@xterm/addon-fit/"
  for arch in darwin-arm64 darwin-x64; do
    native="$modules/node-pty/prebuilds/$arch"
    chmod +x "$native/spawn-helper"
    codesign --force --sign - "$native/spawn-helper" "$native/pty.node"
  done
else
  compile "$(uname -m)" "$BUNDLE/Contents/MacOS/StreamCode"
  printf '%s\n' "$REPO" > "$BUNDLE/Contents/Resources/checkout"
  command -v node > "$BUNDLE/Contents/Resources/node-path" || true
fi
if [ -f "$HERE/AppIcon.icns" ]; then cp "$HERE/AppIcon.icns" "$BUNDLE/Contents/Resources/"; fi
cat > "$BUNDLE/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Stream Code</string>
<key>CFBundleDisplayName</key><string>Stream Code</string>
<key>CFBundleIdentifier</key><string>local.streamcode.app</string>
<key>CFBundleExecutable</key><string>StreamCode</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>2.3.0</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSMicrophoneUsageDescription</key><string>Stream Code uses the microphone for dictation.</string>
<key>NSSpeechRecognitionUsageDescription</key><string>Turn speech into editable text in the prompt field.</string>
<key>NSCameraUsageDescription</key><string>Stream Code can record video prompts.</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
EOF
plutil -lint "$BUNDLE/Contents/Info.plist"
codesign --force --sign - "$BUNDLE"
codesign --verify --strict "$BUNDLE"
if [ -d "$APP" ]; then mv "$APP" "$TMP/previous.app"; fi
if ! mv "$BUNDLE" "$APP"; then
  if [ -d "$TMP/previous.app" ]; then mv "$TMP/previous.app" "$APP"; fi
  exit 1
fi
if [ -d "$TMP/previous.app" ]; then rm -rf "$TMP/previous.app"; fi
echo "Built $APP"
