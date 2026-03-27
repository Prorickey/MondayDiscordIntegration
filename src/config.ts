function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const config = {
  monday: {
    apiKey: requireEnv("MONDAY_API_KEY"),
    boardId: requireEnv("MONDAY_BOARD_ID"),
    statusColumnId: requireEnv("MONDAY_STATUS_COLUMN_ID"),
    dateColumnId: requireEnv("MONDAY_DATE_COLUMN_ID"),
  },
};

export const groupChannelMap: Record<string, string> = {
  [requireEnv("GROUP_1_ID")]: requireEnv("GROUP_1_DISCORD_WEBHOOK"),
  [requireEnv("GROUP_2_ID")]: requireEnv("GROUP_2_DISCORD_WEBHOOK"),
  [requireEnv("GROUP_3_ID")]: requireEnv("GROUP_3_DISCORD_WEBHOOK"),
};

export function getDiscordWebhook(groupId: string): string | undefined {
  return groupChannelMap[groupId];
}
