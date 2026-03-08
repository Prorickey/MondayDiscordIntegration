import type { DiscordEmbed } from "../services/discord.ts";
import type { MondayItem } from "../services/monday.ts";
import { extractColumnText } from "../services/monday.ts";
import { config } from "../config.ts";

// Colors
const COLOR_NEW = 0x57f287;       // green
const COLOR_STATUS = 0x5865f2;    // blue
const COLOR_COMMENT = 0xfee75c;   // yellow
const COLOR_DUE_DATE = 0xed4245;  // orange-red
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

export function buildNewItemEmbed(event: WebhookEvent, item: MondayItem): DiscordEmbed {
  const status = extractColumnText(item, config.monday.statusColumnId);
  const due = extractColumnText(item, config.monday.dateColumnId);
  const assignees = formatAssignees(item);

  return {
    title: `New Item: "${item.name}"`,
    description: `Board: ${event.boardName ?? ""}  |  Group: ${item.group.title}`,
    color: COLOR_NEW,
    fields: [
      ...(status ? [{ name: "Status", value: status, inline: true }] : []),
      { name: "Assigned to", value: assignees, inline: true },
      ...(due ? [{ name: "Due", value: formatDiscordDate(due), inline: true }] : []),
    ],
    url: mondayItemUrl(item.id),
    timestamp: new Date().toISOString(),
  };
}

export function buildStatusChangedEmbed(event: WebhookEvent, item: MondayItem): DiscordEmbed {
  const due = extractColumnText(item, config.monday.dateColumnId);
  const assignees = formatAssignees(item);

  return {
    title: `Status Changed: "${item.name}"`,
    description: `Board: ${event.boardName ?? ""}  |  Group: ${item.group.title}`,
    color: COLOR_STATUS,
    fields: [
      { name: "New Status", value: event.newValue ?? "—", inline: true },
      { name: "Previous Status", value: event.previousValue ?? "—", inline: true },
      { name: "Assigned to", value: assignees, inline: true },
      ...(due ? [{ name: "Due", value: formatDiscordDate(due), inline: true }] : []),
    ],
    url: mondayItemUrl(item.id),
    timestamp: new Date().toISOString(),
  };
}

export function buildCommentEmbed(event: WebhookEvent, item: MondayItem): DiscordEmbed {
  return {
    title: `New Comment on: "${item.name}"`,
    description: `Board: ${event.boardName ?? ""}  |  Group: ${item.group.title}`,
    color: COLOR_COMMENT,
    fields: [
      { name: "Comment", value: event.updateBody?.slice(0, 1024) ?? "—" },
      { name: "By", value: event.userName ?? "Unknown", inline: true },
    ],
    url: mondayItemUrl(item.id),
    timestamp: new Date().toISOString(),
  };
}

export function buildDueDateChangedEmbed(event: WebhookEvent, item: MondayItem): DiscordEmbed {
  const assignees = formatAssignees(item);
  const status = extractColumnText(item, config.monday.statusColumnId);

  return {
    title: `Due Date Changed: "${item.name}"`,
    description: `Board: ${event.boardName ?? ""}  |  Group: ${item.group.title}`,
    color: COLOR_DUE_DATE,
    fields: [
      { name: "New Due Date", value: formatDiscordDate(event.newValue ?? ""), inline: true },
      { name: "Previous Due Date", value: formatDiscordDate(event.previousValue ?? ""), inline: true },
      ...(status ? [{ name: "Status", value: status, inline: true }] : []),
      { name: "Assigned to", value: assignees, inline: true },
    ],
    url: mondayItemUrl(item.id),
    timestamp: new Date().toISOString(),
  };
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

// Shared event shape passed from webhook handler
export interface WebhookEvent {
  type: "create_item" | "create_pulse" | "change_status_column_value" | "change_column_value" | "create_update";
  itemId: string;
  boardId: string;
  boardName?: string;
  groupId: string;
  columnId?: string;
  newValue?: string;
  previousValue?: string;
  updateBody?: string;
  userName?: string;
}
