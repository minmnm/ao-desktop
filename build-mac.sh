#!/bin/sh
set -eu
cd "$(dirname "$0")"
out='build/AO 0.21.0.app/Contents'
mkdir -p "$out/MacOS" "$out/Resources"
cp Info.plist "$out/"
cp AO.icns docs/*licenses.txt "$out/Resources/"
GOPROXY=off GOTOOLCHAIN=local go build -trimpath -tags desktop,production -o "$out/MacOS/AO" .
codesign --force --sign - "build/AO 0.21.0.app"
