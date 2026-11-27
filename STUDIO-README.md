# AI Start Up Company (Test Startup Studio)

An autonomous AI startup studio built on [Paperclip](https://github.com/paperclipai/paperclip) (MIT).
A team of AI agents (CEO, Founder, Product Manager, Developer, QA, Marketing, Sales, Quality Reviewer)
finds an idea, builds a product, launches it and sells it. Owner: Miraziz Erkinaliyev.

## What is ours in this repo
| Path | What it is |
| --- | --- |
| `ui/public/office.html` | Animated "AI Ofis" view of the agents |
| `ui/src/components/OfficeMiniWindow.tsx`, `ui/src/pages/Dashboard.tsx` | AI Ofis mini window on the dashboard |
| `studio/products/_memory/` | Shared company memory (owner, decisions, learnings) |
| `studio/products/*` | Products the agents built (GEO Tracker, Spamwise) |
| `studio/browser/` | Scripts the agents use to drive their own Chrome |
| `tools/ofis` | `ofis start / stop / status / chrome / log` — run the whole office |
| `tools/usage-guard.py` | Claude limit advisor: paces work over each 5-hour window, wakes the CEO |
| `tools/app-ai-startup-company/` | Native macOS app (SwiftUI): splash, start/rest switch, embedded dashboard |

## Not in this repo (on purpose)
Secrets (`.env`, `.dev.vars`), the database, the agents' Chrome profile and logins, logs, `node_modules`.
Agent instructions live in the Paperclip database, not in files.

## Run
```sh
pnpm install
cp tools/ofis tools/usage-guard.py ~/.paperclip-studio/   # once
sh ~/.paperclip-studio/ofis start
```
Build the Mac app: see the header of `tools/app-ai-startup-company/AIStartUp.swift`.
