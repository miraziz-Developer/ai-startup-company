## Browser: Telegram, Instagram, TikTok

The company's social accounts are logged in inside a dedicated Chrome window (the "agents' Chrome").
You drive it from the shell, one command per call:

```sh
B=/Users/mirazizerkinaliyev_dev/projects/ai_company/studio/browser
sh $B/start-chrome.sh                          # once per session; safe to repeat
node $B/pw.mjs tabs                            # list tabs (index, URL, title)
node $B/pw.mjs --tab web.telegram.org snapshot # accessibility tree: roles + names
node $B/pw.mjs --tab web.telegram.org click 'role=button[name="Send"]'
node $B/pw.mjs --tab instagram.com fill 'role=textbox[name="Write a caption..."]' "text"
node $B/pw.mjs --tab tiktok.com type "text into the focused field"
node $B/pw.mjs --tab tiktok.com press Enter
node $B/pw.mjs --tab instagram.com upload 'input[type=file]' /abs/path/video.mp4
node $B/pw.mjs --tab instagram.com screenshot /abs/path/check.png
node $B/pw.mjs open https://web.telegram.org/a/   # new tab; add --tab <match> to reuse one
node $B/pw.mjs --tab example.com close
```

- `--tab` takes part of the tab URL. Every command except `tabs` and a plain `open` needs it.
- Selectors are Playwright selectors: `role=button[name="..."]`, `text=...`, or CSS. Read names from `snapshot` before clicking.
- Loop: `snapshot` → one action → `snapshot` again to confirm it worked. If a selector times out, re-read the snapshot instead of guessing.
- Close the tabs you open when you are done. Never close the main Telegram, Instagram or TikTok tabs.
- If a site shows a login screen, a phone or SMS check, or a CAPTCHA: stop, do not try to get past it, and mark your task blocked with "Board: please log in to <site> in the agents' Chrome".
- Do not change account settings, passwords, profile ownership, or anything involving payments.
