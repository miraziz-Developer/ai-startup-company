#!/bin/sh
# Fix for "Agents' Chrome is not running" when /json/version still answers on 9447:
# background tabs are frozen, so Playwright connectOverCDP hangs. Activating each tab wakes them.
# Does NOT start/restart Chrome.
for id in $(curl -s -m5 http://127.0.0.1:9447/json/list | python3 -c "import json,sys;[print(p['id']) for p in json.load(sys.stdin) if p['type']=='page']"); do
  curl -s -m5 "http://127.0.0.1:9447/json/activate/$id" >/dev/null; sleep 1
done
echo "tabs woken; now run: node studio/browser/pw.mjs tabs"
