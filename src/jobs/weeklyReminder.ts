/**
 * Weekly reminder job — run via cron at 7am every Sunday:
 *   0 7 * * 0 cd /path/to/app && bun run src/jobs/weeklyReminder.ts >> /var/log/monday-bot/weekly.log 2>&1
 */

import { groupChannelMap } from "../config.ts";
import { getItemsDueBetween } from "../services/monday.ts";
import { sendEmbed } from "../services/discord.ts";
import { buildWeeklyDigestEmbed } from "../formatters/messages.ts";
import type { MondayItem } from "../services/monday.ts";

function getWeekRange(): { startDate: string; endDate: string } {
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);

  const start = new Date();
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return { startDate: fmt(start), endDate: fmt(end) };
}

async function run(): Promise<void> {
  const { startDate, endDate } = getWeekRange();
  console.log(`[weeklyReminder] Fetching items due between ${startDate} and ${endDate}`);

  const items = await getItemsDueBetween(startDate, endDate);
  console.log(`[weeklyReminder] Found ${items.length} item(s)`);

  if (items.length === 0) {
    console.log("[weeklyReminder] Nothing due this week — skipping all channels");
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
      console.log(`[weeklyReminder] No items for group ${groupId} — skipping`);
      continue;
    }

    const groupTitle = groupItems[0]!.group.title;
    const embed = buildWeeklyDigestEmbed(groupTitle, groupItems, startDate, endDate);

    console.log(`[weeklyReminder] Posting ${groupItems.length} item(s) to group "${groupTitle}"`);
    await sendEmbed(webhookUrl, embed);
  }

  console.log("[weeklyReminder] Done");
}

run().catch((err) => {
  console.error("[weeklyReminder] Fatal error:", err);
  process.exit(1);
});
