import type { ToolDef } from "../../lib/mcp/types";
import data from "./data.json";

type Event = (typeof data.events)[number];

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(fromISO: string, toISO: string): number {
  const a = new Date(fromISO + "T00:00:00").getTime();
  const b = new Date(toISO + "T00:00:00").getTime();
  return Math.round((b - a) / 86_400_000);
}

function summarise(e: Event) {
  return {
    id: e.id,
    title: e.title,
    category: e.category,
    club: e.club,
    date: e.date,
    time: `${e.startTime}–${e.endTime}`,
    location: e.location,
    registrationRequired: e.registrationRequired,
    seatsLeft: (e as { seatsLeft?: number }).seatsLeft ?? null,
  };
}

export const tools: ToolDef[] = [
  {
    name: "list_events",
    description:
      "List campus events, optionally filtered by date (YYYY-MM-DD) and/or category (Tech Fest, Workshop, Cultural, Entrepreneurship). Defaults to all upcoming events sorted by date and time.",
    inputSchema: {
      type: "object",
      properties: {
        date: { type: "string", description: "Filter to a single date, format YYYY-MM-DD." },
        category: { type: "string", description: "Filter by category, e.g. 'Workshop'." },
      },
    },
    handler: ({ date, category }: { date?: string; category?: string }) => {
      let events = [...data.events];
      if (date) events = events.filter((e) => e.date === date);
      if (category) events = events.filter((e) => e.category.toLowerCase() === category.toLowerCase());
      events.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
      return { count: events.length, events: events.map(summarise) };
    },
  },
  {
    name: "search_events",
    description:
      "Search events by free text across title, club, description, and tags. Use for queries like 'AI workshop', 'music', or 'MCP'.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Free-text search query." },
      },
      required: ["query"],
    },
    handler: ({ query }: { query: string }) => {
      const needle = query.toLowerCase();
      const events = data.events.filter(
        (e) =>
          e.title.toLowerCase().includes(needle) ||
          e.club.toLowerCase().includes(needle) ||
          e.description.toLowerCase().includes(needle) ||
          e.tags.some((t) => t.includes(needle)),
      );
      return { query, count: events.length, events: events.map(summarise) };
    },
  },
  {
    name: "get_event_details",
    description: "Get the full details of a single event by its id or exact-ish title.",
    inputSchema: {
      type: "object",
      properties: {
        idOrTitle: { type: "string", description: "Event id (e.g. EV-2002) or title." },
      },
      required: ["idOrTitle"],
    },
    handler: ({ idOrTitle }: { idOrTitle: string }) => {
      const needle = idOrTitle.toLowerCase();
      const event = data.events.find(
        (e) => e.id.toLowerCase() === needle || e.title.toLowerCase().includes(needle),
      );
      if (!event) return { found: false, message: `No event matched "${idOrTitle}".` };
      return { found: true, event };
    },
  },
  {
    name: "list_upcoming_events",
    description:
      "List events happening within the next N days (default 7) starting from today, sorted chronologically. Great for 'what's happening this week'.",
    inputSchema: {
      type: "object",
      properties: {
        days: { type: "number", description: "Look-ahead window in days. Default 7." },
      },
    },
    handler: ({ days = 7 }: { days?: number }) => {
      const today = todayISO();
      const events = data.events
        .filter((e) => {
          const delta = daysBetween(today, e.date);
          return delta >= 0 && delta <= days;
        })
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
      return { fromDate: today, windowDays: days, count: events.length, events: events.map(summarise) };
    },
  },
];
