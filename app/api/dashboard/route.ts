import { NextResponse } from "next/server";
import { getGateway } from "@/lib/mcp/client";
import { SERVERS } from "@/lib/mcp/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Safely call a tool and JSON-parse its text result; returns null on any failure. */
async function call(toolId: string, args: Record<string, unknown> = {}) {
  try {
    const gateway = getGateway();
    const res = await gateway.callTool(toolId, args);
    if (res.isError) return null;
    return JSON.parse(res.text);
  } catch {
    return null;
  }
}

/**
 * Aggregates a live snapshot from every MCP server for the dashboard cards.
 * Each card's data is fetched in real time from its own server — there is no
 * central database. If a server is down, its card degrades gracefully.
 */
export async function GET() {
  const [special, menu, rooms, events, deadlines, exams] = await Promise.all([
    call("cafeteria__get_todays_special"),
    call("cafeteria__get_menu"),
    call("library__list_available_study_rooms"),
    call("events__list_upcoming_events", { days: 7 }),
    call("academics__get_academic_deadlines", { upcomingOnly: true }),
    call("academics__get_exam_schedule"),
  ]);

  const gateway = getGateway();
  let toolCount = 0;
  try {
    toolCount = (await gateway.listTools()).length;
  } catch {
    /* ignore */
  }

  return NextResponse.json({
    mode: gateway.mode,
    hasApiKey: Boolean(process.env.ANTHROPIC_API_KEY),
    servers: SERVERS.map((s) => ({
      id: s.id,
      label: s.label,
      description: s.description,
      toolCount: s.tools.length,
    })),
    totalTools: toolCount,
    cards: {
      cafeteria: { special, today: menu },
      library: { studyRooms: rooms },
      events: { upcoming: events },
      academics: { deadlines, exams },
    },
  });
}
