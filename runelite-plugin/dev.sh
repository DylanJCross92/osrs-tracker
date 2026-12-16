#!/bin/sh
# Builds the plugin against the RuneLite already installed on this Mac and starts it in developer mode. No Gradle needed.
#
#   ./dev.sh            sync to the local site (http://localhost:4000)
#   ./dev.sh --live     sync to https://tickgains.com
#   ./dev.sh --build    compile only
set -e
cd "$(dirname "$0")"

JARS="$HOME/.runelite/repository2"
if [ ! -d "$JARS" ]; then
	echo "RuneLite's files were not found in $JARS. Open RuneLite once first." >&2
	exit 1
fi
CP=$(find "$JARS" -name '*.jar' | tr '\n' ':')

rm -rf build/classes
mkdir -p build/classes
find src -name '*.java' -print0 | xargs -0 javac --release 11 -encoding UTF-8 -proc:none -cp "$CP" -d build/classes
echo "Compiled."
[ "$1" = "--build" ] && exit 0

URL=http://localhost:4000
[ "$1" = "--live" ] && URL=https://tickgains.com
echo "Starting RuneLite, syncing to $URL"
exec java -ea -Dtickgains.url="$URL" \
	--add-opens=java.base/java.net=ALL-UNNAMED \
	--add-opens=java.base/java.io=ALL-UNNAMED \
	--add-opens=java.desktop/com.apple.eawt=ALL-UNNAMED \
	--add-opens=java.desktop/sun.awt=ALL-UNNAMED \
	--add-opens=java.desktop/java.awt=ALL-UNNAMED \
	-cp "build/classes:$CP" com.tickgains.runelite.TickGainsPluginTest --developer-mode
