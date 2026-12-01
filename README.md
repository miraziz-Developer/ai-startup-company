<div align="center">

# 🏢 AI Start Up Company

**An autonomous AI startup studio: a company whose whole team is AI agents.**

A CEO, Founder, Product Manager, Developer, QA, Marketing, Sales and a Quality Reviewer
find an idea, build the product, launch it and sell it, while a human owner sits on the board.

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![SwiftUI](https://img.shields.io/badge/SwiftUI-macOS-F05138?logo=swift&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## What the agents shipped

| Product | What it is | Status |
|---|---|---|
| **GEO Tracker** | Tracks how often AI assistants (ChatGPT, Gemini…) mention your brand: checker, weekly cron, share-of-voice dashboard, white-label reports | Live on Cloudflare Workers + D1 |
| **Spamwise** | Telegram anti-spam bot for group admins: prefilter + LLM classifier, eval set, Pro plan | Built and deployed, then stopped by the board |
| **MirAI** | A second AI IT company instance that sells bots and landing pages to local businesses: brand, website, contract and proposal templates, demo order bot with tests | In progress |

<p align="center">
  <img src="studio/products/geo-tracker/marketing/assets/screenshot-2-dashboard.png" alt="GEO Tracker dashboard built by the agents" width="720" />
</p>

## What I built on top of the agent platform

| Path | What it is |
|---|---|
| `ui/public/office.html` | **AI Ofis**: an animated office view where you watch every agent work live |
| `ui/src/components/OfficeMiniWindow.tsx`, `ui/src/pages/Dashboard.tsx` | AI Ofis mini window on the dashboard |
| `tools/ofis` | `ofis start / stop / status / chrome / log`: runs the whole office, several companies side by side |
| `tools/usage-guard.py` | **Limit advisor**: paces agent work across each 5-hour model limit window, shares turns between companies, wakes the CEO |
| `tools/app-ai-startup-company/`, `tools/app-mirai/` | Native **macOS apps** (SwiftUI): splash, start/rest switch, embedded dashboard |
| `studio/*/_memory/` | Shared company memory: owner rules, decisions, learnings |
| `studio/browser/` | Scripts the agents use to drive their own Chrome |
| `studio/products/`, `studio/mirai/` | Everything the agents produced: specs, code, QA, brand, marketing |

## How the company works

```mermaid
flowchart LR
    board((Owner / Board)) -->|goals, approvals| ceo[CEO agent]
    ceo --> pm[Product Manager] --> dev[Developer] --> qa[QA]
    ceo --> mkt[Marketing]
    ceo --> sales[Sales]
    qa --> rev[Quality Reviewer]
    rev -->|pass / fail| ceo
    guard[usage-guard] -.->|paces work, wakes CEO| ceo
    mem[(Company memory)] <--> ceo & pm & dev & mkt & sales
```

Anything risky (spending money, signing contracts, refunds) needs board approval. These rules live in the company memory.

## Run it

```sh
pnpm install
cp tools/ofis tools/usage-guard.py ~/.paperclip-studio/   # once
sh ~/.paperclip-studio/ofis start
```

Build the Mac app: see the header of `tools/app-ai-startup-company/AIStartUp.swift`.

Secrets (`.env`, `.dev.vars`), the database, the agents' browser profile, logs and sales lead lists are kept out of this repo on purpose.

---

<sub>Built on <a href="https://github.com/paperclipai/paperclip">Paperclip</a> (MIT, © 2025 Paperclip AI), the open-source agent orchestration platform. The upstream README is in <a href="doc/PAPERCLIP-README.md">doc/PAPERCLIP-README.md</a>. Studio, AI Ofis, limit advisor, macOS apps and products © 2026 Miraziz Erkinaliyev.</sub>
