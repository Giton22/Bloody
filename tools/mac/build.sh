#!/bin/sh
# Makes dist/Bloody.app and dist/Bloody.dmg on a Mac with an Apple chip, from dist/bloody-desktop. The app is signed for nobody ("ad hoc"),
# because the paid signature of Apple is missing. Needs dmgbuild (pip install dmgbuild).
set -eu
cd "$(dirname "$0")/../.."
APP=dist/Bloody.app VERSION=$(sed -n 's/.*version: "\(.*\)".*/\1/p' desktop/package.blood | head -1)
rm -rf "$APP" dist/Bloody.dmg dist/icon.iconset
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" dist/icon.iconset
cp dist/bloody-desktop "$APP/Contents/MacOS/Bloody"
cp -R web "$APP/Contents/Resources/client"
cp LICENSE "$APP/Contents/Resources/licence.txt"; cp docs/licences.txt "$APP/Contents/Resources/licences.txt"
for size in 16 32 128 256 512; do
  sips -z $size $size tools/mac/icon.png --out dist/icon.iconset/icon_${size}x$size.png >/dev/null
  sips -z $((size * 2)) $((size * 2)) tools/mac/icon.png --out dist/icon.iconset/icon_${size}x$size@2x.png >/dev/null
done
iconutil -c icns dist/icon.iconset -o "$APP/Contents/Resources/Bloody.icns"; rm -rf dist/icon.iconset
cat > "$APP/Contents/Info.plist" <<X
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Bloody</string>
<key>CFBundleDisplayName</key><string>Bloody</string>
<key>CFBundleIdentifier</key><string>io.github.giton22.bloody</string>
<key>CFBundleExecutable</key><string>Bloody</string>
<key>CFBundleIconFile</key><string>Bloody</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$VERSION</string>
<key>CFBundleVersion</key><string>$VERSION</string>
<key>LSApplicationCategoryType</key><string>public.app-category.productivity</string>
<key>LSMinimumSystemVersion</key><string>15.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
X
codesign --force --sign - "$APP"
codesign --verify --strict "$APP"
python3 -m dmgbuild -s tools/mac/dmg.py Bloody dist/Bloody.dmg
ls -l dist/Bloody.dmg
