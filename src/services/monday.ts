import { config } from "../config.ts";

const MONDAY_API_URL = "https://api.monday.com/v2";

async function graphql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const response = await fetch(MONDAY_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: config.monday.apiKey,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`Monday API HTTP error: ${response.status}`);
  }

  const json = (await response.json()) as { data?: T; errors?: unknown[] };
  if (json.errors?.length) {
    throw new Error(`Monday API error: ${JSON.stringify(json.errors)}`);
  }

  return json.data as T;
}

export interface MondayItem {
  id: string;
  name: string;
  group: { id: string; title: string };
  column_values: { id: string; text: string; value: string }[];
}

function itemsQuery(boardId: string, dateFilter: string): string {
  // dateFilter is a Monday.com column_values_filter for the date column
  return `
    query {
      boards(ids: [${boardId}]) {
        name
        items_page(
          limit: 200
          query_params: {
            rules: [${dateFilter}]
          }
        ) {
          items {
            id
            name
            group { id title }
            column_values {
              id
              text
              value
            }
          }
        }
      }
    }
  `;
}

interface BoardsResponse {
  boards: {
    name: string;
    items_page: { items: MondayItem[] };
  }[];
}

export async function getItemsDueOn(date: string): Promise<MondayItem[]> {
  // date format: "YYYY-MM-DD"
  // Use between with same date twice — any_of does not work for date columns
  const dateFilter = `{
    column_id: "${config.monday.dateColumnId}",
    compare_value: ["${date}", "${date}"],
    operator: between
  }`;

  const data = await graphql<BoardsResponse>(itemsQuery(config.monday.boardId, dateFilter));
  return data.boards[0]?.items_page.items ?? [];
}

export async function getItemsDueBetween(startDate: string, endDate: string): Promise<MondayItem[]> {
  // Uses between operator with start and end date values
  const dateFilter = `{
    column_id: "${config.monday.dateColumnId}",
    compare_value: ["${startDate}", "${endDate}"],
    operator: between
  }`;

  const data = await graphql<BoardsResponse>(itemsQuery(config.monday.boardId, dateFilter));
  return data.boards[0]?.items_page.items ?? [];
}

export function extractColumnText(item: MondayItem, columnId: string): string {
  return item.column_values.find((cv) => cv.id === columnId)?.text ?? "";
}
