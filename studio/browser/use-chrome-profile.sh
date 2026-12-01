#!/bin/sh
# Copies one of your normal Chrome profiles (with its logins) into the agents' Chrome,
# then starts the agents' Chrome.  Usage:
#   sh studio/browser/use-chrome-profile.sh dfsdfsdfsfdfsdfdsf@gmail.com
# Quit every Chrome window first (Cmd+Q), otherwise the copy is incomplete.
set -e
EMAIL="$1"
SRC_ROOT="$HOME/Library/Application Support/Google/Chrome"
DST_ROOT="$HOME/.paperclip-studio/chrome-profile"
DIR="$(cd "$(dirname "$0")" && pwd)"

if [ -z "$EMAIL" ]; then
  echo "Usage: sh $0 <gmail address of the Chrome profile>" >&2
  exit 1
fi
if pgrep -x "Google Chrome" >/dev/null 2>&1; then
  echo "Chrome is still running. Quit it fully (Cmd+Q), then run this again." >&2
  exit 1
fi

PROFILE_DIR=$(python3 - "$SRC_ROOT/Local State" "$EMAIL" <<'EOF'
import json, sys
state = json.load(open(sys.argv[1]))
email = sys.argv[2].lower()
for key, info in state.get("profile", {}).get("info_cache", {}).items():
    if (info.get("user_name") or "").lower() == email:
        print(key); break
EOF
)
if [ -z "$PROFILE_DIR" ]; then
  echo "No Chrome profile signed in as $EMAIL was found." >&2
  exit 1
fi
echo "Found profile: $PROFILE_DIR"

mkdir -p "$DST_ROOT"
if [ -d "$DST_ROOT/Default" ]; then
  mv "$DST_ROOT/Default" "$DST_ROOT/Default.old.$(date +%Y%m%d%H%M%S)"
fi
rsync -a --exclude 'Cache' --exclude 'Code Cache' --exclude 'GPUCache' \
  "$SRC_ROOT/$PROFILE_DIR/" "$DST_ROOT/Default/"
echo "Copied. Starting the agents' Chrome..."
sh "$DIR/start-chrome.sh"
echo "Done. You can reopen your normal Chrome; the agents use their own copy."
