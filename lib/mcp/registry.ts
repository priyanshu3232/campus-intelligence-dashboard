import type { ServerInfo, ToolDef } from "./types";

import { tools as libraryTools } from "../../mcp-servers/library/tools";
import { tools as cafeteriaTools } from "../../mcp-servers/cafeteria/tools";
import { tools as eventsTools } from "../../mcp-servers/events/tools";
import { tools as academicsTools } from "../../mcp-servers/academics/tools";

/**
 * The single source of truth for the campus MCP servers. Adding a new data
 * source is one entry here plus a folder under mcp-servers/. The dashboard,
 * the stdio client, and the in-process adapter all read from this list.
 */
export interface RegisteredServer extends ServerInfo {
  /** Tool definitions, used directly by the in-process adapter. */
  tools: ToolDef[];
}

export const SERVERS: RegisteredServer[] = [
  {
    id: "library",
    label: "Library",
    description: "Catalogue search, book availability, opening hours, and study-room bookings.",
    entry: "mcp-servers/library/index.ts",
    tools: libraryTools,
  },
  {
    id: "cafeteria",
    label: "Cafeteria",
    description: "Daily menus, today's special, dietary filtering, and serving hours.",
    entry: "mcp-servers/cafeteria/index.ts",
    tools: cafeteriaTools,
  },
  {
    id: "events",
    label: "Events",
    description: "Club events, tech-fest workshops, schedules, and registration info.",
    entry: "mcp-servers/events/index.ts",
    tools: eventsTools,
  },
  {
    id: "academics",
    label: "Academics",
    description: "Handbook & policies, academic deadlines, and the exam schedule.",
    entry: "mcp-servers/academics/index.ts",
    tools: academicsTools,
  },
];

/** Tool names are namespaced as `<serverId>__<toolName>` so the LLM sees unique ids. */
export const NAME_SEP = "__";

export function makeToolId(serverId: string, toolName: string): string {
  return `${serverId}${NAME_SEP}${toolName}`;
}

export function parseToolId(toolId: string): { serverId: string; toolName: string } {
  const idx = toolId.indexOf(NAME_SEP);
  if (idx === -1) return { serverId: "", toolName: toolId };
  return { serverId: toolId.slice(0, idx), toolName: toolId.slice(idx + NAME_SEP.length) };
}
