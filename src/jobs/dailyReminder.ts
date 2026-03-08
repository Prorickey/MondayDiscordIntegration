/**
 * Daily reminder job — run via cron at 7am:
 *   0 7 * * * cd /path/to/app && bun run src/jobs/dailyReminder.ts >> /var/log/monday-bot/daily.log 2>&1
 */

import { groupChannelMap } from "../config.ts";
import { getItemsDueOn } from "../services/monday.ts";
import { sendEmbed } from "../services/discord.ts";
import { buildDailyDigestEmbed } from "../formatters/messages.ts";
import type { MondayItem } from "../services/monday.ts";

function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
}

async function run(): Promise<void> {
  const today = todayISO();
  console.log(`[dailyReminder] Fetching items due on ${today}`);

  const items = await getItemsDueOn(today);
  console.log(`[dailyReminder] Found ${items.length} item(s)`);

  if (items.length === 0) {
    console.log("[dailyReminder] Nothing due today — skipping all channels");
    return;
  }

  // Group items by groupId
  const byGroup = new Map<string, MondayItem[]>();
  for (const item of items) {
    const gid = item.group.id;
    if (!byGroup.has(gid)) byGroup.set(gid, []);
    byGroup.get(gid)!.push(item);
  }

  // Post to each configured channel that has items
  for (const [groupId, webhookUrl] of Object.entries(groupChannelMap)) {
    const groupItems = byGroup.get(groupId);
    if (!groupItems?.length) {
      console.log(`[dailyReminder] No items for group ${groupId} — skipping`);
      continue;
    }

    const groupTitle = groupItems[0]!.group.title;
    const embed = buildDailyDigestEmbed(groupTitle, groupItems, today);

    console.log(`[dailyReminder] Posting ${groupItems.length} item(s) to group "${groupTitle}"`);
    await sendEmbed(webhookUrl, embed);
  }

  console.log("[dailyReminder] Done");
}

run().catch((err) => {
  console.error("[dailyReminder] Fatal error:", err);
  process.exit(1);
});
