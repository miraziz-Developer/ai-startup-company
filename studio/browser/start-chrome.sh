#!/bin/sh
# Opens the agents' own Chrome window (separate profile, never your personal one).
# Agents control it through pw.mjs on 127.0.0.1:9447.
PROFILE="$HOME/.paperclip-studio/chrome-profile"
PORT=9447
# Only treat the port as ours if Chrome was started with OUR profile.
if curl -s "http://127.0.0.1:$PORT/json/version" >/dev/null 2>&1; then
  if pgrep -f -- "--user-data-dir=$PROFILE" >/dev/null 2>&1; then
    echo "Agents' Chrome is already running on port $PORT"
    exit 0
  fi
  echo "Agents' Chrome answers on port $PORT (profile could not be verified from this shell)."
  exit 0
fi
mkdir -p "$PROFILE"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --user-data-dir="$PROFILE" \
  --remote-debugging-port=$PORT \
  --remote-debugging-address=127.0.0.1 \
  --no-first-run --no-default-browser-check \
  https://web.telegram.org/a/ https://www.instagram.com/ https://www.tiktok.com/ \
  >/dev/null 2>&1 &
for i in 1 2 3 4 5 6 7 8 9 10; do
  curl -s "http://127.0.0.1:$PORT/json/version" >/dev/null 2>&1 && { echo "Agents' Chrome started on port $PORT"; exit 0; }
  sleep 1
done
echo "Chrome did not open the debugging port" >&2
exit 1
