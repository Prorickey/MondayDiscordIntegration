# Monday.com → Discord Integration

Self-hosted TypeScript/Bun service that posts Monday.com board updates to Discord channels in real-time, plus daily/weekly digest reminders.

## Features

- **Real-time webhooks** — new items, status changes, comments, and due-date changes post to Discord immediately
- **Daily reminder** — 7am digest of tasks due today, routed to 3 Discord channels by board group
- **Weekly reminder** — Sunday 7am digest of tasks due that week, routed to 3 Discord channels by board group
- **Zero build step** — Bun runs TypeScript directly

## Setup

### 1. Copy env file and fill in values

```bash
cp .env.example .env
```

Required values:
- `MONDAY_API_KEY` — from Monday.com developer settings
- `MONDAY_WEBHOOK_SECRET` — the signing secret shown when you create the webhook in Monday.com
- `MONDAY_BOARD_ID` — numeric board ID from the URL
- `MONDAY_STATUS_COLUMN_ID` — the column ID for the status column (e.g., `status`)
- `MONDAY_DATE_COLUMN_ID` — the column ID for the due date column (e.g., `date`)
- `GROUP_1_ID`, `GROUP_2_ID`, `GROUP_3_ID` — group IDs from Monday.com (inspect the API or board URL)
- `GROUP_1_DISCORD_WEBHOOK`, etc. — Discord webhook URLs for each channel

### 2. Install dependencies

```bash
bun install
```

### 3. Run the webhook server

**Dev (auto-restart on changes):**
```bash
bun dev
```

**Production via PM2:**
```bash
pm2 start "bun run src/server.ts" --name monday-discord
pm2 save
```

**Production via systemd:**
```ini
[Unit]
Description=Monday Discord Integration
After=network.target

[Service]
WorkingDirectory=/path/to/monday-discord-integration
ExecStart=/usr/local/bin/bun run src/server.ts
Restart=always
EnvironmentFile=/path/to/monday-discord-integration/.env

[Install]
WantedBy=multi-user.target
```

### 4. Expose the server

The server runs on port 3000 (configurable via `PORT`). Put nginx or Caddy in front for HTTPS:

```nginx
location /webhook {
    proxy_pass http://localhost:3000;
    proxy_set_header X-Real-IP $remote_addr;
}
```

### 5. Register the webhook in Monday.com

Go to your board → Integrations → Webhooks → Create webhook.
URL: `https://yourserver.com/webhook`
Events to subscribe: `create_pulse`, `change_column_value`, `create_update`

### 6. Add crontab entries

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

**Test webhook with curl:**
```bash
curl -X POST http://localhost:3000/webhook \
  -H "Content-Type: application/json" \
  -d '{"challenge": "test123"}'
# Should return: {"challenge":"test123"}
```

**Health check:**
```bash
curl http://localhost:3000/health
```

## Routing Logic

Each Monday.com board group maps to exactly one Discord channel via the `GROUP_N_ID` / `GROUP_N_DISCORD_WEBHOOK` env vars. Events from groups not in the map are silently ignored.

## Event Filtering

| Event | Posted to Discord? |
|---|---|
| New item created | Yes (green embed) |
| Status column changed | Yes (blue embed) |
| Due date column changed | Yes (orange embed) |
| Comment posted | Yes (yellow embed) |
| Any other column changed | No |
