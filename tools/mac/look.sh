#!/bin/sh
# Opens the finished app on a Mac with nothing real in it, and takes pictures into dist/look. For a computer that nobody uses:
# it presses keys and shows windows.
set -u
cd "$(dirname "$0")/../.."
OUT=dist/look TRY="${RUNNER_TEMP:-/tmp}/bloody-look"
rm -rf "$OUT" "$TRY"; mkdir -p "$OUT" "$TRY"
shot() { sleep "$2"; screencapture -x "$OUT/$1.png"; }
press() { osascript -e "tell application \"System Events\" to $1" || echo "Could not press: $1"; }
# A letter after the other, the way a person types. The window takes in only so many at once.
types() { osascript -e 'on run argv' -e 'repeat with aLetter in characters of (item 1 of argv)' -e 'tell application "System Events" to keystroke (aLetter as text)' -e 'delay 0.03' -e 'end repeat' -e 'end run' "$1" || echo "Could not type: $1"; }

echo "What the app needs from the system:"; otool -L dist/Bloody.app/Contents/MacOS/Bloody
hdiutil attach dist/Bloody.dmg; open /Volumes/Bloody; shot image 4
osascript -e 'tell application "Finder" to close every window'; hdiutil detach /Volumes/Bloody

node tools/seed.mjs "$TRY" 11999
node tools/fake-model.mjs 11999 & MODEL=$!
node tools/fake-maker.mjs install "$TRY/programs"
start() { open -n dist/Bloody.app --stdout "$OUT/app.txt" --stderr "$OUT/app.txt" --env BLOODY_KEYS=file --env BLOODY_BROWSER_WINDOW=none --env "BLOODY_HOME=$1" --env "PATH=$TRY/programs:$PATH" --args "$2"; }
start "$TRY/home" "$TRY/bloody"; shot window 8
swiftc -O tools/mac/click.swift -o "$TRY/click"
"$TRY/click" 194 52; shot search 2; press 'key code 53'
"$TRY/click" 100 236 right; shot menu 2; press 'key code 53'
"$TRY/click" 100 236; press 'keystroke "tour"'; press 'key code 36'; shot works 6
press 'keystroke "b" using command down'; shot aside 2; press 'keystroke "b" using command down'
press 'keystroke "," using command down'; shot settings 2
press 'key code 53'; press 'keystroke "n" using command down'; types 'use: open_page {"address":"https://example.com"}'; press 'key code 36'; shot page 8
press 'key code 36 using command down'; shot opened 12
pkill -x Bloody; sleep 2; mkdir -p "$TRY/empty" "$TRY/work"
start "$TRY/empty" "$TRY/work"; shot first 8
pgrep -x Bloody >/dev/null && echo "It runs" || { echo "It does not run"; cat "$OUT/app.txt"; ls ~/Library/Logs/DiagnosticReports; cp ~/Library/Logs/DiagnosticReports/Bloody* "$OUT/" 2>/dev/null; FAILED=1; }
pkill -x Bloody; kill $MODEL
exit ${FAILED:-0}
