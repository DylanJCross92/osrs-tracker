#!/bin/sh
# Writes the copy of the plugin that goes in its public GitHub repository, for the RuneLite Plugin Hub, and checks that it compiles on its own.
# Only the files named here are copied, so local scripts and notes can't be published by accident.
#
#   ./export.sh                 writes to build/publish
#   ./export.sh ~/some/folder   writes there instead (an existing .git in it is left alone)
set -e
cd "$(dirname "$0")"
OUT="${1:-build/publish}"

mkdir -p "$OUT"
rm -rf "$OUT/src"
for f in LICENSE README.md icon.png build.gradle settings.gradle runelite-plugin.properties .gitignore src; do
	cp -R "$f" "$OUT/"
done
find "$OUT" -name .DS_Store -not -path '*/.git/*' -delete

JARS="$HOME/.runelite/repository2"
if [ -d "$JARS" ]; then
	TMP=$(mktemp -d)
	CP=$(find "$JARS" -name '*.jar' | tr '\n' ':')
	find "$OUT/src" -name '*.java' -print0 | xargs -0 javac --release 11 -encoding UTF-8 -proc:none -cp "$CP" -d "$TMP"
	rm -rf "$TMP"
	echo "Compiled."
fi
echo "Ready in $(cd "$OUT" && pwd)"
