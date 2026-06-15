"use client";

import { useEffect, useRef, useState } from "react";
import { renderMarkdown } from "@/lib/markdown";

interface ToolTrace {
  server: string;
  tool: string;
  ok: boolean;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  trace?: ToolTrace[];
}

const SUGGESTIONS = [
  "Is 'Clean Code' available in the library?",
  "What's for lunch today?",
  "What events are happening this week?",
  "When is the course add/drop deadline?",
  "Any vegan options in the cafeteria?",
];

const GREETING: Message = {
  role: "assistant",
  content:
    "Hi! I'm your **Campus Intelligence Assistant**. Ask me about the **library**, **cafeteria**, **events**, or **academics** — I'll query each campus system live and bring the answer back here.",
};

export default function ChatAssistant() {
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || loading) return;

    const history = [...messages, { role: "user" as const, content: question }];
    setMessages(history);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Send only user/assistant turns (skip the local greeting's leading position is fine).
        body: JSON.stringify({
          messages: history.map(({ role, content }) => ({ role, content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || "Request failed");
      setMessages((m) => [...m, { role: "assistant", content: data.reply, trace: data.toolTrace }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: `⚠️ ${(err as Error).message}` },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  return (
    <aside className="assistant">
      <div className="assistant-head">
        <h2>✦ AI Assistant</h2>
        <p>Routes your question to the right campus MCP server in real time.</p>
      </div>

      <div className="messages" ref={scrollRef}>
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <div
              className="bubble"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }}
            />
            {m.trace && m.trace.length > 0 && (
              <div className="trace">
                {m.trace.map((t, j) => (
                  <span key={j} className={`chip ${t.ok ? "" : "err"}`} title={`${t.server} server`}>
                    {t.server}·{t.tool}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="msg assistant">
            <div className="bubble">
              <span className="typing">
                <span /> <span /> <span />
              </span>
            </div>
          </div>
        )}
      </div>

      {messages.length <= 1 && (
        <div className="suggestions">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="composer">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask about books, food, events, deadlines…"
          rows={1}
        />
        <button onClick={() => send(input)} disabled={loading || !input.trim()}>
          Send
        </button>
      </div>
    </aside>
  );
}
