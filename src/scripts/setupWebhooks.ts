/**
 * Creates (or recreates) Monday.com webhooks for this board.
 *
 * Usage:
 *   bun run src/scripts/setupWebhooks.ts https://yourserver.com/webhook
 */

import { config } from "../config.ts";

const MONDAY_API_URL = "https://api.monday.com/v2";

async function graphql<T>(query: string): Promise<T> {
  const response = await fetch(MONDAY_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: config.monday.apiKey,
    },
    body: JSON.stringify({ query }),
  });
  const json = (await response.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join(", "));
  return json.data as T;
}

const WEBHOOK_EVENTS = [
  "create_item",
  "change_status_column_value",
  "create_update",
] as const;

async function deleteExistingWebhooks(): Promise<void> {
  const data = await graphql<{ webhooks: { id: string; event: string }[] }>(
    `{ webhooks(board_id: ${config.monday.boardId}) { id event } }`
  );

  for (const webhook of data.webhooks) {
    console.log(`Deleting existing webhook ${webhook.id} (${webhook.event})`);
    await graphql(`mutation { delete_webhook(id: ${webhook.id}) { id } }`);
  }
}

async function createWebhook(url: string, event: string): Promise<string> {
  const data = await graphql<{ create_webhook: { id: string } }>(
    `mutation { create_webhook(board_id: ${config.monday.boardId}, url: "${url}", event: ${event}) { id } }`
  );
  return data.create_webhook.id;
}

async function run(): Promise<void> {
  const baseUrl = process.argv[2];
  if (!baseUrl) {
    console.error("Usage: bun run src/scripts/setupWebhooks.ts https://yourserver.com/webhook");
    process.exit(1);
  }

  const url = config.webhookToken
    ? `${baseUrl}?token=${encodeURIComponent(config.webhookToken)}`
    : baseUrl;

  console.log(`Setting up webhooks for board ${config.monday.boardId} → ${url}\n`);

  await deleteExistingWebhooks();

  for (const event of WEBHOOK_EVENTS) {
    const id = await createWebhook(url, event);
    console.log(`Created webhook ${id} for event: ${event}`);
  }

  console.log("\nDone!");
}

run().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
