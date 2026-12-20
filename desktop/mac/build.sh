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
  git -C "$REPO" ls-files -- adapters engines public shared setup.sh setup.mjs studio.mjs package.json |
    while IFS= read -r file; do
      mkdir -p "$runtime/$(dirname "$file")"
      cp "$REPO/$file" "$runtime/$file"
    done
  sdk="$REPO/node_modules/@anthropic-ai/claude-agent-sdk"
  if [ ! -f "$sdk/sdk.mjs" ]; then
    echo "Run npm ci before building the macOS disk image." >&2
    exit 1
  fi
  mkdir -p "$runtime/node_modules/@anthropic-ai"
  cp -R "$sdk" "$runtime/node_modules/@anthropic-ai/"
  node "$REPO/packaging/stage-mac-speech.mjs" "$runtime/node_modules"
  find "$runtime/node_modules" -type f \( -name '*.dylib' -o -name '*.node' \) -exec codesign --force --sign - {} \;
  # Load the copied package from the app, independently of checkout modules.
  node --input-type=module - "$runtime/node_modules/transcribe-cpp/dist/index.js" <<'JS'
import {pathToFileURL} from 'node:url'
const speech=await import(pathToFileURL(process.argv[2]))
const backends=await speech.getAvailableBackendsAsync()
if(!backends.length)throw Error('Packaged speech runtime has no available backend.')
console.log('Packaged speech runtime loaded successfully.')
JS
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
<key>CFBundleShortVersionString</key><string>2.3.5</string>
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
