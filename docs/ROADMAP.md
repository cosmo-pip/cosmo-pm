# Cosmo PM Roadmap

## Phase 1: Core Integrations (Week 1)

### Linear Integration
- [x] API key configured (in TOOLS.md)
- [x] Query tickets by team/state
- [x] Create tickets from Slack threads
- [ ] **Handoff workflow** — DES done → VEN ticket
  - Detect state change to "Done" (webhook or poll)
  - Pull Figma links from description
  - Find linked Slack thread
  - Create VEN ticket with template
  - Link tickets bidirectionally
  - Notify in Slack

### Daily Digest
- [ ] Query open tickets by team
- [ ] Group by state (In Progress, Todo, Backlog)
- [ ] Calculate age/staleness
- [ ] Format with Slack blocks
- [ ] Schedule via cron (9am CT)

## Phase 2: Watchers (Week 2)

### Figma Watcher
- [ ] Figma API client
- [ ] Poll for version changes (webhook not reliable)
- [ ] Detect component library updates
- [ ] Notify design channel
- [ ] Track change history

### Feedback Aggregator
- [ ] Monitor Discord #feedback channel
- [ ] Extract UI bug mentions (keyword + context)
- [ ] Check for duplicates
- [ ] Auto-create DES tickets
- [ ] React with 🎫 when ticketed

### PR Preview Notifier
- [ ] Watch GitHub webhooks (or poll deploy status)
- [ ] Detect Vercel/Netlify preview URLs
- [ ] Match to design tickets
- [ ] Ping designer for visual QA
- [ ] Track approval

## Phase 3: Review & Assets (Week 3)

### Design Review Queue
- [ ] Track tickets in "In Review" state
- [ ] Calculate time-in-review
- [ ] Escalate after 2 days
- [ ] Slack nudges with direct links

### Asset Library
- [ ] Index Figma files from team project
- [ ] Extract component names
- [ ] Build searchable index
- [ ] Slack command: `/assets search [term]`
- [ ] Return thumbnail + link

## Phase 4: Communication (Week 4)

### Standup Bot
- [ ] Daily prompt (configurable time)
- [ ] Questions: Did/Doing/Blockers
- [ ] Collect responses async
- [ ] Compile summary
- [ ] Post to team channel

### Competitive Intel
- [ ] List of competitor URLs
- [ ] Scheduled screenshot (weekly)
- [ ] Diff detection (optional)
- [ ] Archive to folder/Figma
- [ ] Notable changes alert

## Technical Decisions

### Polling vs Webhooks
- **Linear**: Webhooks preferred (they support it)
- **Figma**: Polling (webhook unreliable for file changes)
- **GitHub**: Webhooks (well supported)
- **Discord/Slack**: Already connected via OpenClaw

### State Storage
- JSON files for simple persistence
- Consider SQLite if complexity grows

### Deployment
- Runs alongside OpenClaw gateway
- Could be separate Node process
- Or OpenClaw skill that activates on schedules

## Integration Points with OpenClaw

Cosmo PM can either:
1. **Be a skill** — loaded by OpenClaw, called on demand
2. **Be a service** — separate process, OpenClaw calls its API
3. **Be embedded** — logic lives in AGENTS.md + cron jobs

For now, **option 3** makes sense — keep it simple:
- Cron jobs for scheduled tasks
- Direct API calls from main session
- State in workspace files

As it grows, can extract to standalone service.

## Priority Order

1. **Handoff workflow** — highest impact, manual process today
2. **Daily digest** — quick win, useful immediately
3. **Feedback aggregator** — reduces missed bug reports
4. **Design review queue** — prevents stale reviews
5. **Figma watcher** — nice to have
6. **Asset library** — convenience feature
7. **Standup bot** — team of 2 may not need formal standups
8. **Competitive intel** — low urgency but valuable over time
9. **PR preview notifier** — depends on eng deploy process
