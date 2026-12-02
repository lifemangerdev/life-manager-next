#!/bin/bash
set -euo pipefail

source_dir="$(cd "$(dirname "$0")" && pwd)"
output_dir="${1:-$source_dir/dist}"
mkdir -p "$output_dir"
output_dir="$(cd "$output_dir" && pwd)"
staging="$(mktemp -d)"
trap 'rm -rf -- "$staging"' EXIT

app="$staging/Life Manager App Usage.app"
mkdir -p "$app/Contents/MacOS"
cp "$source_dir/Info.plist" "$app/Contents/"
export CLANG_MODULE_CACHE_PATH="$staging/module-cache"
for arch in arm64 x86_64; do
    swiftc -O -target "${arch}-apple-macosx12.0" \
        "$source_dir/UsageHistory.swift" "$source_dir/LifeManagerSync.swift" "$source_dir/main.swift" -o "$staging/$arch"
done
lipo -create "$staging/arm64" "$staging/x86_64" -output "$app/Contents/MacOS/LifeManagerAppUsage"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
ditto -c -k --keepParent "$app" "$staging/Life-Manager-App-Usage-macOS.zip"
cp "$staging/Life-Manager-App-Usage-macOS.zip" "$output_dir/"
printf '%s\n' "$output_dir/Life-Manager-App-Usage-macOS.zip"
