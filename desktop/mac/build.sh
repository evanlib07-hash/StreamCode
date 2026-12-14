#!/bin/sh
# Builds ~/Applications/Larp Code.app: a native WebKit window around the local server.
# Usage: sh desktop/mac/build.sh [output.app]
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../.." && pwd)
APP=${1:-"$HOME/Applications/Larp Code.app"}
NODE_DIR=$(dirname "$(command -v node)")
TMP=$(mktemp -d)
swiftc -O -o "$TMP/Larp Code" "$HERE/LarpCode.swift" -framework Cocoa -framework WebKit
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
mv "$TMP/Larp Code" "$APP/Contents/MacOS/Larp Code"
sed -e "s|__PATH__|$NODE_DIR:\$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin|" -e "s|__REPO__|$REPO|" "$HERE/start.sh" > "$APP/Contents/Resources/start.sh"
if [ -f "$HERE/AppIcon.icns" ]; then cp "$HERE/AppIcon.icns" "$APP/Contents/Resources/"; fi
cat > "$APP/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Larp Code</string>
<key>CFBundleDisplayName</key><string>Larp Code</string>
<key>CFBundleIdentifier</key><string>local.larpcode.app</string>
<key>CFBundleExecutable</key><string>Larp Code</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>2.3.0</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSMicrophoneUsageDescription</key><string>Larp Code uses the microphone for dictation.</string>
<key>NSCameraUsageDescription</key><string>Larp Code can record video prompts.</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
EOF
codesign --force --sign - "$APP" >/dev/null 2>&1 || true
rm -rf "$TMP"
echo "Built $APP"
