import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { config } from "./config.ts";
import { handleWebhook } from "./handlers/webhook.ts";

const app = new Hono();

app.get("/health", (c) => c.json({ status: "ok" }));
app.post("/webhook", handleWebhook);

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Monday→Discord integration running on port ${info.port}`);
});
