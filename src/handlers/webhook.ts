import type { Context } from "hono";
import { createHmac } from "crypto";
import { config, getDiscordWebhook } from "../config.ts";
import { sendEmbed } from "../services/discord.ts";
import type { MondayItem } from "../services/monday.ts";
import {
  buildNewItemEmbed,
  buildStatusChangedEmbed,
  buildCommentEmbed,
  buildDueDateChangedEmbed,
  type WebhookEvent,
} from "../formatters/messages.ts";

// Monday.com sends raw body for HMAC verification — we need the raw bytes
function verifySignature(rawBody: string, signature: string): boolean {
  const hmac = createHmac("sha256", config.monday.webhookSecret);
  hmac.update(rawBody);
  const expected = hmac.digest("hex");
  // Monday sends "sha256=<hex>" format
  const provided = signature.startsWith("sha256=") ? signature.slice(7) : signature;
  return expected === provided;
}

interface MondayWebhookPayload {
  challenge?: string;
  event?: {
    type: string;
    pulseId?: number;
    boardId?: number;
    boardName?: string;
    groupId?: string;
    columnId?: string;
    value?: {
      label?: { text?: string };
      date?: string;
      previousValue?: { label?: { text?: string }; date?: string };
    };
    previousValue?: unknown;
    update?: {
      body?: string;
      creator?: { name?: string };
    };
    userName?: string;
    // create_pulse event embeds the item data
    pulseName?: string;
    item?: MondayItem;
  };
}

export async function handleWebhook(c: Context): Promise<Response> {
  const rawBody = await c.req.text();

  // Parse JSON manually since we already consumed the body
  let payload: MondayWebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  // Monday.com challenge handshake (first-time webhook registration)
  if (payload.challenge) {
    return c.json({ challenge: payload.challenge });
  }

  // Verify token query param if configured
  if (config.webhookToken) {
    const token = new URL(c.req.url).searchParams.get("token");
    if (token !== config.webhookToken) {
      console.error("Webhook token verification failed");
      return c.json({ error: "Unauthorized" }, 401);
    }
  }

  // Verify HMAC signature only if a secret is configured
  if (config.monday.webhookSecret) {
    const signature = c.req.header("x-monday-signature") ?? "";
    if (!verifySignature(rawBody, signature)) {
      console.error("Webhook signature verification failed");
      return c.json({ error: "Unauthorized" }, 401);
    }
  }

  const ev = payload.event;
  if (!ev) return c.json({ ok: true });

  const itemId = String(ev.pulseId ?? "");
  const boardId = String(ev.boardId ?? "");
  const groupId = ev.groupId ?? "";

  const webhookUrl = getDiscordWebhook(groupId);
  if (!webhookUrl) {
    // Group not in our map — silently ignore
    console.log(`Ignoring event for unknown groupId: ${groupId}`);
    return c.json({ ok: true });
  }

  const baseEvent: WebhookEvent = {
    type: ev.type as WebhookEvent["type"],
    itemId,
    boardId,
    boardName: ev.boardName,
    groupId,
    columnId: ev.columnId,
  };

  try {
    if (ev.type === "create_item" || ev.type === "create_pulse") {
      const item = ev.item ?? buildFakeItem(itemId, groupId, ev.pulseName ?? "New Item");
      const embed = buildNewItemEmbed(baseEvent, item);
      await sendEmbed(webhookUrl, embed);
    } else if (ev.type === "change_status_column_value" || ev.type === "change_column_value") {
      if (ev.type === "change_status_column_value" || ev.columnId === config.monday.statusColumnId) {
        const newText = ev.value?.label?.text ?? "";
        const prevText = (ev.previousValue as { label?: { text?: string } })?.label?.text ?? "";
        const item = ev.item ?? buildFakeItem(itemId, groupId, ev.pulseName ?? "Item");
        const embed = buildStatusChangedEmbed(
          { ...baseEvent, newValue: newText, previousValue: prevText },
          item
        );
        const sends = [sendEmbed(webhookUrl, embed)];
        if (config.statusChannelWebhook) sends.push(sendEmbed(config.statusChannelWebhook, embed));
        await Promise.all(sends);
      } else if (ev.columnId === config.monday.dateColumnId) {
        const newDate = ev.value?.date ?? "";
        const prevDate = (ev.previousValue as { date?: string })?.date ?? "";
        const item = ev.item ?? buildFakeItem(itemId, groupId, ev.pulseName ?? "Item");
        const embed = buildDueDateChangedEmbed(
          { ...baseEvent, newValue: newDate, previousValue: prevDate },
          item
        );
        await sendEmbed(webhookUrl, embed);
      }
      // Other column changes are ignored
    } else if (ev.type === "create_update") {
      const item = ev.item ?? buildFakeItem(itemId, groupId, ev.pulseName ?? "Item");
      const embed = buildCommentEmbed(
        {
          ...baseEvent,
          updateBody: ev.update?.body,
          userName: ev.update?.creator?.name ?? ev.userName,
        },
        item
      );
      await sendEmbed(webhookUrl, embed);
    }
  } catch (err) {
    console.error("Error sending Discord embed:", err);
    // Return 200 so Monday doesn't retry endlessly; log for debugging
  }

  return c.json({ ok: true });
}

// Minimal item stub when Monday doesn't embed full item data in the event
function buildFakeItem(id: string, groupId: string, name: string): MondayItem {
  return {
    id,
    name,
    group: { id: groupId, title: groupId },
    column_values: [],
  };
}
