import type { ToolDef } from "../../lib/mcp/types";
import data from "./data.json";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
type MealName = "breakfast" | "lunch" | "dinner";

function todayName(): string {
  return DAYS[new Date().getDay()];
}

/** Falls back to the nearest day we have a menu for, so the demo never returns empty. */
function resolveDay(day?: string): string {
  const menuDays = Object.keys(data.menu);
  if (day) {
    const match = menuDays.find((d) => d.toLowerCase() === day.toLowerCase());
    if (match) return match;
  }
  const today = todayName();
  return menuDays.includes(today) ? today : menuDays[0];
}

export const tools: ToolDef[] = [
  {
    name: "get_menu",
    description:
      "Get the cafeteria menu for a given day and/or meal (breakfast, lunch, dinner). Defaults to today's full menu. Each item includes price (INR) and dietary tags.",
    inputSchema: {
      type: "object",
      properties: {
        day: { type: "string", description: "Day of week, e.g. 'Monday'. Defaults to today." },
        meal: { type: "string", enum: ["breakfast", "lunch", "dinner"], description: "Optional specific meal." },
      },
    },
    handler: ({ day, meal }: { day?: string; meal?: MealName }) => {
      const resolved = resolveDay(day);
      const dayMenu = (data.menu as Record<string, Record<string, unknown>>)[resolved];
      if (meal) {
        return { day: resolved, meal, items: dayMenu[meal] ?? [] };
      }
      return { day: resolved, menu: dayMenu };
    },
  },
  {
    name: "get_todays_special",
    description: "Get today's special / featured combo at the cafeteria, including price and availability window.",
    inputSchema: { type: "object", properties: {} },
    handler: () => data.todaysSpecial,
  },
  {
    name: "find_items_by_dietary",
    description:
      "Find menu items across the week that match a dietary requirement such as 'vegan', 'vegetarian', 'gluten-free', 'halal', or 'dairy-free'.",
    inputSchema: {
      type: "object",
      properties: {
        tag: { type: "string", description: "Dietary tag to filter by, e.g. 'vegan'." },
        day: { type: "string", description: "Optional: restrict to a single day." },
      },
      required: ["tag"],
    },
    handler: ({ tag, day }: { tag: string; day?: string }) => {
      const needle = tag.toLowerCase();
      const days = day ? [resolveDay(day)] : Object.keys(data.menu);
      const matches: Array<Record<string, unknown>> = [];
      for (const d of days) {
        const dayMenu = (data.menu as Record<string, Record<string, any[]>>)[d];
        for (const meal of Object.keys(dayMenu)) {
          for (const item of dayMenu[meal]) {
            if ((item.dietary as string[]).some((t) => t.toLowerCase() === needle)) {
              matches.push({ day: d, meal, ...item });
            }
          }
        }
      }
      return { tag, matchCount: matches.length, items: matches };
    },
  },
  {
    name: "get_cafeteria_hours",
    description: "Get the cafeteria serving hours for breakfast, lunch, and dinner, plus weekend brunch info.",
    inputSchema: { type: "object", properties: {} },
    handler: () => data.hours,
  },
];
