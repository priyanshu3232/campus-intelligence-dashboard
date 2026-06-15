import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getGateway, type UnifiedTool } from "./mcp/client";
import { parseToolId } from "./mcp/registry";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-4-8";
const MAX_AGENT_STEPS = 6;

const SYSTEM_PROMPT = `You are the Campus Intelligence Assistant for a university.

You answer student questions by calling tools that are backed by independent campus
data sources (MCP servers): the Library, Cafeteria, Events, and Academics offices.

Guidelines:
- Always answer from tool results — never invent library availability, menus, event
  times, deadlines, or policies. If a tool returns nothing useful, say so plainly.
- Pick the smallest set of tools that answers the question. A question may span
  multiple sources (e.g. "what's for lunch and what events are on today" → cafeteria
  + events); call each relevant tool.
- Lead with the direct answer, then a short supporting detail. Use compact markdown
  (bold labels, short lists). Keep it scannable — students are usually on mobile.
- When you cite a fact, it should be traceable to a tool result you actually received.`;

/** One tool invocation, surfaced to the UI so students can see which source answered. */
export interface ToolTrace {
  server: string;
  tool: string;
  args: Record<string, unknown>;
  ok: boolean;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface OrchestratorResult {
  reply: string;
  toolTrace: ToolTrace[];
  /** "claude" when the LLM drove the conversation, "fallback" for the keyless router. */
  mode: "claude" | "fallback";
}

function toAnthropicTools(tools: UnifiedTool[]): Anthropic.Tool[] {
  return tools.map((t) => ({
    name: t.toolId,
    description: `[${t.serverLabel}] ${t.description}`,
    input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
  }));
}

/**
 * Runs a manual tool-use loop: Claude picks tools, we route each call to the right
 * MCP server through the gateway, feed results back, and repeat until Claude answers.
 */
export async function runChat(history: ChatTurn[]): Promise<OrchestratorResult> {
  const gateway = getGateway();
  const tools = await gateway.listTools();
  const toolTrace: ToolTrace[] = [];

  if (!process.env.ANTHROPIC_API_KEY) {
    return fallbackRouter(history, tools, gateway, toolTrace);
  }

  const client = new Anthropic();
  const messages: Anthropic.MessageParam[] = history.map((t) => ({
    role: t.role,
    content: t.content,
  }));
  const anthropicTools = toAnthropicTools(tools);

  for (let step = 0; step < MAX_AGENT_STEPS; step++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      tools: anthropicTools,
      messages,
    });

    if (response.stop_reason !== "tool_use") {
      return { reply: extractText(response.content), toolTrace, mode: "claude" };
    }

    messages.push({ role: "assistant", content: response.content });

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      const { serverId, toolName } = parseToolId(block.name);
      const args = (block.input ?? {}) as Record<string, unknown>;
      const result = await gateway.callTool(block.name, args);
      toolTrace.push({ server: serverId, tool: toolName, args, ok: !result.isError });
      toolResults.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: result.text,
        is_error: result.isError,
      });
    }
    messages.push({ role: "user", content: toolResults });
  }

  // Ran out of steps — make one final, tool-free pass to summarise what we have.
  const finalResponse = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      ...messages,
      { role: "user", content: "Answer now using the information gathered so far." },
    ],
  });
  return { reply: extractText(finalResponse.content), toolTrace, mode: "claude" };
}

function extractText(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

/* --------------------------------------------------------------------------
 * Keyless fallback: a deterministic keyword router so the demo works without an
 * ANTHROPIC_API_KEY. It still exercises the real MCP gateway — it just picks the
 * tool by keyword instead of by LLM reasoning.
 * ------------------------------------------------------------------------ */
const KEYWORD_ROUTES: Array<{ match: RegExp; toolId: string; buildArgs: (q: string) => Record<string, unknown> }> = [
  { match: /\b(book|library|borrow|isbn|study room|catalogue|catalog)\b/i, toolId: "library__search_books", buildArgs: (q) => ({ query: stripStopwords(q) }) },
  { match: /\b(menu|lunch|dinner|breakfast|cafeteria|canteen|eat|food|vegan|vegetarian)\b/i, toolId: "cafeteria__get_menu", buildArgs: () => ({}) },
  { match: /\b(event|workshop|fest|club|talk|hackathon|competition|happening)\b/i, toolId: "events__list_upcoming_events", buildArgs: () => ({ days: 7 }) },
  { match: /\b(deadline|exam|policy|handbook|attendance|grade|gpa|plagiarism|register)\b/i, toolId: "academics__get_academic_deadlines", buildArgs: () => ({ upcomingOnly: true }) },
];

function stripStopwords(q: string): string {
  return q
    .replace(/\b(is|the|a|an|do|you|have|book|available|find|search|for|me|can|i|get|about|library|in|on|at|of|please|there|any)\b/gi, " ")
    .replace(/[?.!]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fallbackRouter(
  history: ChatTurn[],
  tools: UnifiedTool[],
  gateway: ReturnType<typeof getGateway>,
  toolTrace: ToolTrace[],
): Promise<OrchestratorResult> {
  const question = [...history].reverse().find((t) => t.role === "user")?.content ?? "";
  const route = KEYWORD_ROUTES.find((r) => r.match.test(question));

  if (!route || !tools.some((t) => t.toolId === route.toolId)) {
    return {
      reply:
        "I can help with **library** books, the **cafeteria** menu, campus **events**, and **academic** deadlines/policies. " +
        "Try asking e.g. *“Is Clean Code available in the library?”* or *“What events are on this week?”*\n\n" +
        "_(Running without an ANTHROPIC_API_KEY — using the built-in keyword router. Add a key in `.env.local` for full natural-language understanding.)_",
      toolTrace,
      mode: "fallback",
    };
  }

  const { serverId, toolName } = parseToolId(route.toolId);
  const args = route.buildArgs(question);
  const result = await gateway.callTool(route.toolId, args);
  toolTrace.push({ server: serverId, tool: toolName, args, ok: !result.isError });

  const label = tools.find((t) => t.toolId === route.toolId)?.serverLabel ?? serverId;
  return {
    reply:
      `Here's what the **${label}** server returned for your question:\n\n` +
      "```json\n" +
      result.text +
      "\n```\n\n" +
      "_(Keyword router — add an ANTHROPIC_API_KEY in `.env.local` for conversational answers.)_",
    toolTrace,
    mode: "fallback",
  };
}
