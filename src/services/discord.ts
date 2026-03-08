export interface DiscordEmbed {
  title: string;
  description?: string;
  color: number;
  fields?: { name: string; value: string; inline?: boolean }[];
  url?: string;
  footer?: { text: string };
  timestamp?: string;
}

export async function sendEmbed(
  webhookUrl: string,
  embed: DiscordEmbed
): Promise<void> {
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ embeds: [embed] }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Discord webhook failed ${response.status}: ${text}`);
  }
}

export async function sendEmbeds(
  webhookUrl: string,
  embeds: DiscordEmbed[]
): Promise<void> {
  // Discord allows up to 10 embeds per message
  for (let i = 0; i < embeds.length; i += 10) {
    const batch = embeds.slice(i, i + 10);
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: batch }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Discord webhook failed ${response.status}: ${text}`);
    }
  }
}
