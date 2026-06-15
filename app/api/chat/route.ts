import { NextResponse } from "next/server";
import { runChat, type ChatTurn } from "@/lib/orchestrator";

// MCP servers run as child processes (stdio) — this route must run on Node.js.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { messages?: ChatTurn[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: "`messages` must be a non-empty array." }, { status: 400 });
  }
  const cleaned: ChatTurn[] = messages
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content }));

  if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== "user") {
    return NextResponse.json({ error: "Conversation must end with a user message." }, { status: 400 });
  }

  try {
    const result = await runChat(cleaned);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[/api/chat] error:", err);
    return NextResponse.json(
      { error: "The assistant failed to respond.", detail: (err as Error).message },
      { status: 500 },
    );
  }
}
