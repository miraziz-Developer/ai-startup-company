#!/bin/sh
# Keeps the Spamwise bot running on this machine (restarts on crash). Stop: kill the run.sh process.
cd "$(dirname "$0")"
while true; do node src/index.js >> logs/bot.log 2>&1; echo "$(date -u +%FT%TZ) bot exited, restarting in 5s" >> logs/bot.log; sleep 5; done
