/**
 * Shared contract used by both sides of the Model Context Protocol boundary.
 *
 * Each campus data source defines a list of `ToolDef`s. The MCP server
 * (mcp-servers/<domain>/index.ts) registers them over the real MCP protocol,
 * and the in-process adapter (used on serverless hosts) calls the same handlers
 * directly. One definition, two transports — they can never drift apart.
 */
export interface ToolDef {
  /** Tool name exposed to the LLM, e.g. "search_books". Must be unique per server. */
  name: string;
  /** Natural-language description the LLM uses to decide when to call this tool. */
  description: string;
  /** JSON Schema for the tool arguments (MCP + Anthropic both consume JSON Schema). */
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
  /**
   * Executes the tool and returns a JSON-serialisable result. Typed as `any`
   * because arguments are validated against `inputSchema` at the protocol
   * boundary — each handler then narrows to its own concrete shape.
   */
  handler: (args: any) => unknown | Promise<unknown>;
}

/** Metadata describing one independent MCP server (a campus data source). */
export interface ServerInfo {
  /** Stable id, also used as the namespace prefix for tools, e.g. "library". */
  id: string;
  /** Human-friendly name shown in the dashboard. */
  label: string;
  /** Short description of what this data source covers. */
  description: string;
  /** Path (relative to repo root) to the server entrypoint for stdio transport. */
  entry: string;
}
