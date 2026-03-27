import type { DiscordEmbed } from "../services/discord.ts";
import type { MondayItem } from "../services/monday.ts";
import { extractColumnText } from "../services/monday.ts";
import { config } from "../config.ts";

// Colors
const COLOR_DAILY = 0xff9f1a;     // orange
const COLOR_WEEKLY = 0x5865f2;    // blue

function mondayItemUrl(itemId: string): string {
  return `https://ncssm-corp.monday.com/boards/${config.monday.boardId}/pulses/${itemId}`;
}

// Converts "YYYY-MM-DD" → Discord timestamp <t:UNIX:D> (e.g. "March 8, 2026")
// Falls back to the raw string if parsing fails, or "—" if empty.
function formatDiscordDate(dateStr: string): string {
  if (!dateStr) return "—";
  const ms = Date.parse(dateStr);
  if (isNaN(ms)) return dateStr;
  return `<t:${Math.floor(ms / 1000)}:D>`;
}

function formatAssignees(item: MondayItem): string {
  const cv = item.column_values.find((c) => c.id === "person");
  if (!cv?.text) return "Unassigned";
  return cv.text;
}

export function buildDailyDigestEmbed(
  groupTitle: string,
  items: MondayItem[],
  date: string
): DiscordEmbed {
  const lines = items.map((item) => {
    const status = extractColumnText(item, config.monday.statusColumnId);
    const assignees = formatAssignees(item);
    const url = mondayItemUrl(item.id);
    return `• [${item.name}](${url})${status ? ` — ${status}` : ""}${assignees !== "Unassigned" ? ` | ${assignees}` : ""}`;
  });

  return {
    title: `Tasks Due Today — ${groupTitle}`,
    description: lines.join("\n") || "No tasks due today.",
    color: COLOR_DAILY,
    footer: { text: `Date: ${date}` },
    timestamp: new Date().toISOString(),
  };
}

export function buildWeeklyDigestEmbed(
  groupTitle: string,
  items: MondayItem[],
  startDate: string,
  endDate: string
): DiscordEmbed {
  const lines = items.map((item) => {
    const due = extractColumnText(item, config.monday.dateColumnId);
    const status = extractColumnText(item, config.monday.statusColumnId);
    const assignees = formatAssignees(item);
    const url = mondayItemUrl(item.id);
    return `• [${item.name}](${url})${due ? ` — Due: ${formatDiscordDate(due)}` : ""}${status ? ` | ${status}` : ""}${assignees !== "Unassigned" ? ` | ${assignees}` : ""}`;
  });

  return {
    title: `Tasks Due This Week — ${groupTitle}`,
    description: lines.join("\n") || "No tasks due this week.",
    color: COLOR_WEEKLY,
    footer: { text: `Week: ${startDate} → ${endDate}` },
    timestamp: new Date().toISOString(),
  };
}
