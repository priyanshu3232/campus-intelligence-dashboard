import "server-only";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SERVERS, makeToolId, parseToolId } from "./registry";

export type McpMode = "stdio" | "inproc";

export interface UnifiedTool {
  toolId: string; // namespaced, e.g. "library__search_books"
  serverId: string;
  serverLabel: string;
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ToolResult {
  text: string;
  isError?: boolean;
}

export interface McpGateway {
  mode: McpMode;
  listTools(): Promise<UnifiedTool[]>;
  callTool(toolId: string, args: Record<string, unknown>): Promise<ToolResult>;
}

function resolveMode(): McpMode {
  const explicit = process.env.MCP_MODE as McpMode | undefined;
  if (explicit === "stdio" || explicit === "inproc") return explicit;
  // Serverless hosts can't spawn child processes — fall back to in-process.
  return process.env.VERCEL ? "inproc" : "stdio";
}

/* --------------------------------------------------------------------------
 * In-process gateway: calls the same ToolDef handlers directly. Used on
 * serverless hosts. No protocol overhead, identical results.
 * ------------------------------------------------------------------------ */
function createInprocGateway(): McpGateway {
  return {
    mode: "inproc",
    async listTools() {
      return SERVERS.flatMap((s) =>
        s.tools.map((t) => ({
          toolId: makeToolId(s.id, t.name),
          serverId: s.id,
          serverLabel: s.label,
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
        })),
      );
    },
    async callTool(toolId, args) {
      const { serverId, toolName } = parseToolId(toolId);
      const server = SERVERS.find((s) => s.id === serverId);
      const tool = server?.tools.find((t) => t.name === toolName);
      if (!tool) return { text: `Unknown tool: ${toolId}`, isError: true };
      try {
        const result = await tool.handler(args ?? {});
        return { text: JSON.stringify(result, null, 2) };
      } catch (err) {
        return { text: `Error in ${toolId}: ${(err as Error).message}`, isError: true };
      }
    },
  };
}

/* --------------------------------------------------------------------------
 * stdio gateway: spawns each MCP server as a child process and speaks the
 * real Model Context Protocol over stdio. This is the "independent servers
 * queried in real time" architecture from the brief.
 * ------------------------------------------------------------------------ */
function createStdioGateway(): McpGateway {
  const clients = new Map<string, Client>();
  let connecting: Promise<void> | null = null;

  async function connectAll(): Promise<void> {
    if (connecting) return connecting;
    connecting = (async () => {
      await Promise.all(
        SERVERS.map(async (s) => {
          if (clients.has(s.id)) return;
          const transport = new StdioClientTransport({
            command: process.execPath, // the node binary running Next
            args: ["--import", "tsx", path.resolve(process.cwd(), s.entry)],
            stderr: "inherit",
          });
          const client = new Client(
            { name: "campus-dashboard-orchestrator", version: "1.0.0" },
            { capabilities: {} },
          );
          await client.connect(transport);
          clients.set(s.id, client);
        }),
      );
    })();
    return connecting;
  }

  return {
    mode: "stdio",
    async listTools() {
      await connectAll();
      const all: UnifiedTool[] = [];
      for (const s of SERVERS) {
        const client = clients.get(s.id);
        if (!client) continue;
        const { tools } = await client.listTools();
        for (const t of tools) {
          all.push({
            toolId: makeToolId(s.id, t.name),
            serverId: s.id,
            serverLabel: s.label,
            name: t.name,
            description: t.description ?? "",
            inputSchema: (t.inputSchema as Record<string, unknown>) ?? { type: "object", properties: {} },
          });
        }
      }
      return all;
    },
    async callTool(toolId, args) {
      await connectAll();
      const { serverId, toolName } = parseToolId(toolId);
      const client = clients.get(serverId);
      if (!client) return { text: `No MCP server connected for "${serverId}".`, isError: true };
      const res = (await client.callTool({ name: toolName, arguments: args ?? {} })) as {
        content?: Array<{ type: string; text?: string }>;
        isError?: boolean;
      };
      const text = (res.content ?? [])
        .filter((c) => c.type === "text")
        .map((c) => c.text ?? "")
        .join("\n");
      return { text, isError: res.isError };
    },
  };
}

// Cache the gateway across hot reloads / requests in dev.
const globalForMcp = globalThis as unknown as { __campusMcpGateway?: McpGateway };

export function getGateway(): McpGateway {
  if (!globalForMcp.__campusMcpGateway) {
    globalForMcp.__campusMcpGateway = resolveMode() === "inproc" ? createInprocGateway() : createStdioGateway();
  }
  return globalForMcp.__campusMcpGateway;
}
