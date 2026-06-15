/**
 * Connects to every campus MCP server over stdio and lists its tools — proves the
 * servers speak the real Model Context Protocol. Run with: npm run mcp:inspect
 */
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SERVERS } from "../lib/mcp/registry";

async function inspect() {
  for (const server of SERVERS) {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: ["--import", "tsx", path.resolve(process.cwd(), server.entry)],
      stderr: "inherit",
    });
    const client = new Client({ name: "mcp-inspector", version: "1.0.0" }, { capabilities: {} });
    await client.connect(transport);
    const { tools } = await client.listTools();
    console.log(`\n● ${server.label} (${server.id}) — ${tools.length} tools`);
    for (const t of tools) {
      console.log(`   • ${t.name}: ${t.description?.slice(0, 70)}…`);
    }
    // Smoke-test one call per server.
    const first = tools[0];
    if (first) {
      const res = await client.callTool({ name: first.name, arguments: {} });
      const text = (res.content as Array<{ type: string; text?: string }>)
        .find((c) => c.type === "text")?.text ?? "";
      console.log(`   → ${first.name}() returned ${text.length} chars`);
    }
    await client.close();
  }
  console.log("\n✓ All MCP servers responded over stdio.\n");
  process.exit(0);
}

inspect().catch((err) => {
  console.error("Inspector failed:", err);
  process.exit(1);
});
