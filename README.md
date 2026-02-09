# kanban_check

Simple script to check a GitHub Project (GoodDollar kanban), detect updates, and write a message log.

## What it does

- Reads issues from a GitHub Project V2 board
- Detects:
  - new items in `Ready-For-Assignment`
  - status changes since the last run
- Appends a human-readable update message to `data/messages.txt`
- Stores last-seen status in `data/registry.json`

## Requirements

- Node.js 18+ (uses built-in `fetch`)
- Yarn or npm
- A GitHub token with access to the target org/project

## Setup

1. Install dependencies:

```bash
yarn install
```

2. Create `.env.local` in the repo root:

```env
GITHUB_TOKEN=your_github_token_here
# Optional (defaults shown):
# GH_ORG=GoodDollar
# GH_PROJECT_NUMBER=5
```

## Run

```bash
node kanban_check.js
```

## Output files

- `data/registry.json`: saved status snapshot per issue id
- `data/messages.txt`: appended update messages for each run with changes

## Typical usage

Run it manually when you want updates, or schedule it (cron/GitHub Actions) to run periodically.
