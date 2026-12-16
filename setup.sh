#!/bin/sh
set -eu
umask 077
cd -P "$(dirname "$0")"
if command -v node >/dev/null 2>&1 && node -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)"; then
    exec node setup.mjs "$@"
fi

case "$(uname -s)" in
    Darwin) platform=darwin ;;
    Linux) platform=linux ;;
    *) echo 'Install Node.js 22 or newer and run node setup.mjs.' >&2; exit 1 ;;
esac
case "$(uname -m)" in
    arm64|aarch64) arch=arm64 ;;
    x86_64|amd64) arch=x64 ;;
    *) echo 'Install Node.js 22 or newer for this processor.' >&2; exit 1 ;;
esac
# Avoid creating the new data folder until Node can migrate the old one.
runtime="$HOME/.local/share/StreamCodeRuntime/v24-$platform-$arch"
data="$HOME/.local/share/Stream Code"
if [ ! -d "$data" ]; then data="$HOME/.local/share/Larp Code"; fi
if [ -x "$data/runtime/v24-$platform-$arch/bin/node" ]; then runtime="$data/runtime/v24-$platform-$arch"; fi
testdir=${STREAMCODE_TEST_DIR:-${LARP_TEST_DIR:-}}
if [ -n "$testdir" ]; then runtime="$testdir/runtime/v24-$platform-$arch"; fi
if [ ! -x "$runtime/bin/node" ]; then
    for arg in "$@"; do
        case "$arg" in
            --check|--no-install) echo 'Node.js 22 or newer is required.' >&2; exit 1 ;;
            --dry-run|--help|-h) echo 'Setup would install a private Node.js 24 runtime and run setup.mjs.'; exit 0 ;;
        esac
    done
    echo 'Downloading a private Node.js 24 runtime from nodejs.org for Stream Code...'
    mkdir -p "$runtime"
    source_url='https://nodejs.org/dist/latest-v24.x'
    curl --fail --silent --show-error --retry 2 "$source_url/SHASUMS256.txt" -o "$runtime/checksums.txt"
    entry=$(grep -E "^[0-9A-Fa-f]{64} +node-v24[.][0-9]+[.][0-9]+-$platform-$arch[.]tar[.]gz$" "$runtime/checksums.txt" | head -n 1)
    if [ -z "$entry" ]; then echo 'No matching Node.js archive in the official manifest.' >&2; exit 1; fi
    archive=${entry##* }
    expected=${entry%% *}
    curl --fail --silent --show-error --retry 2 "$source_url/$archive" -o "$runtime/node.tar.gz"
    if command -v sha256sum >/dev/null 2>&1; then
        digest=$(sha256sum "$runtime/node.tar.gz")
    else
        digest=$(shasum -a 256 "$runtime/node.tar.gz")
    fi
    if [ "${digest%% *}" != "$expected" ]; then
        echo 'Node.js SHA-256 verification failed before extraction.' >&2
        exit 1
    fi
    tar -xzf "$runtime/node.tar.gz" -C "$runtime" --strip-components=1
fi
export PATH="$runtime/bin:$PATH"
exec "$runtime/bin/node" setup.mjs "$@"
