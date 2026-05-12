# ModMind — Queue Intelligence for Reddit Moderators

ModMind is a moderation tool built on Reddit's Developer Platform (Devvit) that brings intelligent queue triage, precedent detection, and workload analytics to mod teams of any size.

## What It Does

### Queue Triage
Instead of a flat list of reports, ModMind groups incoming reports into clusters by violation type and severity. Mods instantly see "Spam HIGH — 47 reports" rather than clicking through 200 individual items.

### Precedent Detection  
When a reported post matches content previously actioned by your mod team, ModMind automatically sends a modmail alert showing what action was taken before and by whom. Eliminates inconsistent moderation decisions.

### Trend Analytics
A 7-day bar chart shows daily report volume and top violation types so lead mods can spot spikes, identify patterns, and adjust rules proactively.

### Mod Workload Tracker
Tracks per-moderator action counts for the week. Lead mods can see who is carrying the load and redistribute work before burnout happens.

## How To Use

1. Install ModMind on your subreddit from the App Directory
2. A dashboard post is created automatically — pin it for your mod team
3. Reports are classified and clustered automatically in the background
4. Use **ModMind: Log Action** on any post to record your decision
5. Check the dashboard daily for queue status, trends, and workload

## Violation Types Detected
- Spam
- Harassment  
- Ban Evasion
- Misinformation
- Self-Promotion
- Rule Violation

## Built With
- Devvit 0.12 (React web view template)
- Hono (server routing)
- Redis (persistent storage)
- TypeScript + React