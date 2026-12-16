#!/bin/sh
# A Jagex account can only log in to a client the Jagex Launcher started, so the test client (dev.sh) needs a saved login. This restarts the Jagex
# Launcher with RuneLite's --insecure-write-credentials switched on, waits for you to press Play, and tells you when the login has been saved.
#
#   ./login.sh           save the login
#   ./login.sh --clear   delete it again, and close the Jagex Launcher so it opens normally next time
CREDS="$HOME/.runelite/credentials.properties"
LAUNCHER="Jagex Launcher.app/Contents/MacOS/Jagex Launcher"

close_launcher() {
	pkill -f "$LAUNCHER" || return 0
	for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
		pgrep -f "$LAUNCHER" >/dev/null || return 0
		sleep 1
	done
	echo "The Jagex Launcher won't close. Force quit it (Option+Command+Esc), then run this again."
	return 1
}

if [ "$1" = "--clear" ]; then
	rm -f "$CREDS"
	launchctl unsetenv RUNELITE_ARGS
	close_launcher || exit 1
	echo "Saved login deleted. The Jagex Launcher will open normally next time."
	exit 0
fi

if [ -s "$CREDS" ]; then
	echo "A login is already saved. Run dev.sh, or './login.sh --clear' first to save a new one."
	exit 0
fi
if pgrep -f "RuneLite.app/Contents/MacOS/RuneLite|TickGainsPluginTest" >/dev/null; then
	echo "RuneLite is open. Quit it (and the test client), then run this again."
	exit 1
fi

echo "Closing the Jagex Launcher..."
close_launcher || exit 1

# Set both ways, since the launcher may start RuneLite as its own child or through macOS. Unset again however this script ends.
trap 'launchctl unsetenv RUNELITE_ARGS' EXIT
trap 'exit 130' INT TERM
launchctl setenv RUNELITE_ARGS --insecure-write-credentials
open --env RUNELITE_ARGS=--insecure-write-credentials -a "Jagex Launcher" || exit 1

echo "The Jagex Launcher is opening. Choose RuneLite and click Play. Waiting up to 3 minutes..."
waited=0
while [ "$waited" -lt 180 ]; do
	if [ -s "$CREDS" ]; then
		chmod 600 "$CREDS"
		echo ""
		echo "Login saved. Quit RuneLite, then run dev.sh."
		exit 0
	fi
	sleep 1
	waited=$((waited + 1))
done

echo ""
echo "No login was saved. If RuneLite did open, tell Claude, because then the setting isn't reaching it."
exit 1
