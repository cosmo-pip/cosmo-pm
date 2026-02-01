# Cosmo PM

Personal design team assistant for Venice. Automates workflows, tracks tickets, and keeps the team in sync.

## Features

### 🎫 Design → Eng Handoff
When a DES ticket is marked done, automatically create a VEN ticket with:
- Figma links
- Design specs
- Original Slack thread context
- Acceptance criteria

### 📬 Daily/Weekly Digest
Morning ping with:
- Open tickets by state
- Blocked items needing attention
- Upcoming deadlines
- Recently completed work

### 👀 Design Review Queue
- Track items waiting for review
- Auto-nudge after configurable delay
- Slack reminders for stale reviews

### 🎨 Figma Watcher
- Monitor Figma file changes
- Notify when components are updated
- Track design system changes

### 🔍 Competitive Intel
- Periodic screenshots of competitor apps
- Flag UI changes
- Build comparison library

### 📢 Feedback Aggregator
- Watch Discord/support channels for UI bug mentions
- Auto-create tickets with context
- Dedupe similar reports

### 📁 Asset Library
- Index of Figma files, icons, brand assets
- Quick search via Slack/command
- Track asset versions

### 🗣️ Standup Bot
- Async standup prompts
- Compile responses for quick sync
- Track blockers over time

### 🔗 PR Preview Notifier
- Detect when eng deploys a preview
- Ping design for visual QA
- Track approval status

## Architecture

```
cosmo-pm/
├── src/
│   ├── integrations/
│   │   ├── linear.ts       # Linear API client
│   │   ├── figma.ts        # Figma API client
│   │   ├── slack.ts        # Slack integration
│   │   └── discord.ts      # Discord watcher
│   ├── workflows/
│   │   ├── handoff.ts      # Design → Eng handoff
│   │   ├── digest.ts       # Daily/weekly digest
│   │   ├── review.ts       # Review queue management
│   │   ├── competitive.ts  # Competitor monitoring
│   │   ├── feedback.ts     # Feedback aggregation
│   │   └── standup.ts      # Async standups
│   ├── watchers/
│   │   ├── figma.ts        # Figma change detection
│   │   ├── pr-preview.ts   # Preview deployment detection
│   │   └── channels.ts     # Discord/Slack monitoring
│   └── index.ts
├── config/
│   └── default.yaml
├── templates/
│   ├── handoff-ticket.md
│   ├── digest.md
│   └── standup-prompt.md
└── data/
    ├── assets.json         # Asset library index
    └── competitors.json    # Competitor tracking
```

## Setup

```bash
npm install
cp config/default.yaml config/local.yaml
# Edit config/local.yaml with API keys
npm run dev
```

## Configuration

Required API keys:
- **Linear** — API key with read/write access
- **Figma** — Personal access token
- **Slack** — Bot token (optional, for Slack features)

## Usage

Cosmo PM runs as a background service and integrates with OpenClaw for conversational interaction.

### Commands (via OpenClaw/Slack)

```
/digest         — Get current ticket summary
/handoff DES-XX — Create eng handoff for ticket
/review         — Show review queue
/assets search  — Search asset library
/standup        — Start standup prompt
```

## Roadmap

- [ ] Linear integration (handoff workflow)
- [ ] Daily digest generation
- [ ] Figma webhook listener
- [ ] Competitive screenshot automation
- [ ] Discord feedback watcher
- [ ] Asset library indexer
- [ ] Standup bot
- [ ] PR preview detection

---

Built with 🪶 by Cosmo
