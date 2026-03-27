# Monday.com → Discord Integration

Bun/TypeScript cron service that posts daily and weekly task reminders from a Monday.com board to Discord channels.

## Features

- **Daily reminder** — 7am digest of tasks due today, routed to Discord channels by board group
- **Weekly reminder** — Sunday 7am digest of tasks due that week, routed to Discord channels by board group
- **Zero build step** — Bun runs TypeScript directly
- **Zero dependencies** — uses only Bun built-ins

## Setup

### 1. Copy env file and fill in values

```bash
cp .env.example .env
```

Required values:
- `MONDAY_API_KEY` — from Monday.com developer settings
- `MONDAY_BOARD_ID` — numeric board ID from the URL
- `MONDAY_STATUS_COLUMN_ID` — the column ID for the status column (e.g., `status`)
- `MONDAY_DATE_COLUMN_ID` — the column ID for the due date column (e.g., `date4`)
- `GROUP_1_ID`, `GROUP_2_ID`, `GROUP_3_ID` — group IDs from Monday.com
- `GROUP_1_DISCORD_WEBHOOK`, `GROUP_2_DISCORD_WEBHOOK`, `GROUP_3_DISCORD_WEBHOOK` — Discord webhook URLs for each channel

### 2. Install dependencies

```bash
bun install
```

### 3. Add crontab entries

```cron
# Daily reminder at 7am
0 7 * * * cd /path/to/monday-discord-integration && bun run src/jobs/dailyReminder.ts >> /var/log/monday-bot/daily.log 2>&1

# Weekly reminder at 7am every Sunday
0 7 * * 0 cd /path/to/monday-discord-integration && bun run src/jobs/weeklyReminder.ts >> /var/log/monday-bot/weekly.log 2>&1
```

Create the log directory:
```bash
sudo mkdir -p /var/log/monday-bot
sudo chown $USER /var/log/monday-bot
```

## Manual Testing

**Test daily reminder:**
```bash
bun run daily
```

**Test weekly reminder:**
```bash
bun run weekly
```

## Routing Logic

Each Monday.com board group maps to exactly one Discord channel via the `GROUP_N_ID` / `GROUP_N_DISCORD_WEBHOOK` env vars. Groups not in the map are skipped.

## License

[MIT](LICENSE)
