# 🎓 Unified Campus Intelligence Dashboard

A single web dashboard with an embedded **AI assistant** that answers natural-language
questions about campus life — *“Is Clean Code available in the library?”*, *“What’s for
lunch?”*, *“When’s the add/drop deadline?”* — by routing each question to **independent
[MCP](https://modelcontextprotocol.io) servers**, one per campus data source, and querying
them **live**. There is **no giant central database**: every answer is fetched in real time
from the source that owns the data.

![architecture](https://img.shields.io/badge/architecture-MCP%20microservers-4338ca) ![stack](https://img.shields.io/badge/stack-Next.js%2015%20%C2%B7%20Claude-6d28d9)

> **Deployed demo:** _<add your Vercel URL here>_
> **Demo video:** _<add your 5–10 min screen recording link here>_

---

## ✨ Features

- **Independent MCP servers per data source** — `library`, `cafeteria`, `events`, `academics`.
  Each is its own process exposing real MCP tools over the protocol (15 tools total).
- **AI assistant with real-time tool routing** — Claude reads your question, decides which
  server(s) to query, calls their tools, and synthesises a grounded answer. A query can span
  multiple sources (e.g. *“what’s for lunch and what events are on today?”*).
- **Unified dashboard** — a live snapshot from every server in one view: today’s cafeteria
  special, upcoming events, free study rooms, and academic deadlines.
- **No central database** — data is pulled live from each MCP server on every request.
- **Source transparency** — every assistant answer shows which `server·tool` produced it.
- **Works without an API key** — a built-in keyword router keeps the demo functional (and
  still exercises the real MCP servers) until you add an `ANTHROPIC_API_KEY`.

---

## 🧱 Architecture

```
                ┌──────────────────────────────────────────────┐
   Browser ───▶ │  Next.js dashboard UI + AI chat (React 19)    │
                └───────────────┬──────────────────────────────┘
                                │  POST /api/chat   GET /api/dashboard
                                ▼
                ┌──────────────────────────────────────────────┐
                │  Orchestrator (lib/orchestrator.ts)           │
                │  Claude tool-calling loop  ◀── or keyword      │
                │  fallback when no API key                      │
                └───────────────┬──────────────────────────────┘
                                │  MCP gateway (lib/mcp/client.ts)
                                │  speaks real MCP over stdio
            ┌───────────────────┼───────────────────┬───────────────────┐
            ▼                   ▼                   ▼                   ▼
   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
   │  Library MCP │   │ Cafeteria MCP│   │  Events MCP  │   │ Academics MCP│
   │  (4 tools)   │   │  (4 tools)   │   │  (4 tools)   │   │  (3 tools)   │
   └──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘
```

**Two transports, one tool definition.** Each domain defines its tools once in
`mcp-servers/<domain>/tools.ts`. Those tools are wrapped by a real **stdio MCP server**
(`index.ts`) *and* are callable in-process. The gateway picks the transport via `MCP_MODE`:

| `MCP_MODE` | Behaviour | Use for |
|---|---|---|
| `stdio` *(default)* | Orchestrator spawns each MCP server as a child process and talks the real Model Context Protocol over stdio. | Local dev + demo video — shows true independent servers. |
| `inproc` | Orchestrator calls the same tool logic in-process (no child processes). | Serverless hosts like Vercel, where spawning processes is restricted. Auto-selected when `VERCEL` is set. |

Either way the tool logic and results are identical — the protocol layer is swappable.

---

## 🛠 Tech stack

| Layer | Technology |
|---|---|
| Frontend | **Next.js 15** (App Router), **React 19**, plain CSS (no UI framework) |
| Orchestration / API | Next.js Route Handlers (Node.js runtime) |
| AI | **Anthropic Claude** (`@anthropic-ai/sdk`) with native tool calling |
| MCP servers | **`@modelcontextprotocol/sdk`** over stdio, run with **`tsx`** |
| Language | TypeScript |
| Hosting | Vercel (frontend + API) — `MCP_MODE=inproc` |

---

## 🚀 Getting started

### Prerequisites
- Node.js 20+ (developed on Node 22)

### 1. Install
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env.local
```
Then edit `.env.local`:
```ini
ANTHROPIC_API_KEY=sk-ant-...      # optional — omit to use the keyword fallback
ANTHROPIC_MODEL=claude-opus-4-8   # or claude-sonnet-4-6
MCP_MODE=stdio
```
> Get a key at <https://console.anthropic.com/settings/keys>. Without one, the dashboard and
> a keyword-based assistant still work — great for a first look.

### 3. Run
```bash
npm run dev
```
Open <http://localhost:3000>.

### 4. (Optional) Verify the MCP servers directly
```bash
npm run mcp:inspect
```
Connects to all four servers over stdio and lists/calls their tools — handy proof that the
real protocol is in play, and useful for your demo video.

---

## 📂 Project structure

```
campus-intelligence-dashboard/
├─ app/
│  ├─ page.tsx                  # dashboard page
│  ├─ layout.tsx, globals.css   # shell + styles
│  └─ api/
│     ├─ chat/route.ts          # AI assistant endpoint
│     └─ dashboard/route.ts     # live snapshot aggregator
├─ components/
│  ├─ DashboardView.tsx         # status pills + live cards
│  └─ ChatAssistant.tsx         # chat UI with source-trace chips
├─ lib/
│  ├─ orchestrator.ts           # Claude tool-loop + keyword fallback
│  ├─ markdown.ts               # tiny markdown renderer for chat
│  └─ mcp/
│     ├─ client.ts              # MCP gateway (stdio + inproc)
│     ├─ registry.ts            # the list of campus MCP servers
│     └─ types.ts               # shared ToolDef contract
├─ mcp-servers/
│  ├─ _shared/create-server.ts  # wraps ToolDefs in a stdio MCP server
│  ├─ library/    (data.json, tools.ts, index.ts)
│  ├─ cafeteria/  (data.json, tools.ts, index.ts)
│  ├─ events/     (data.json, tools.ts, index.ts)
│  └─ academics/  (data.json, tools.ts, index.ts)
└─ scripts/inspect-mcp.ts       # MCP smoke-test CLI
```

---

## 🧠 How the AI assistant works

1. The browser POSTs the conversation to `/api/chat`.
2. The orchestrator asks the **MCP gateway** for every available tool (namespaced as
   `library__search_books`, `cafeteria__get_menu`, …) and hands them to Claude.
3. Claude decides which tools to call. Each call is routed to the owning MCP server, executed,
   and the result is fed back — looping until Claude has enough to answer.
4. The reply, plus the list of `server·tool` calls it made, is returned and rendered.

If `ANTHROPIC_API_KEY` is unset, a deterministic keyword router stands in — it still calls the
real MCP servers, just without conversational understanding.

### Adding a new campus data source
1. Create `mcp-servers/<name>/` with `data.json`, `tools.ts` (export a `ToolDef[]`), and an
   `index.ts` that calls `startStdioServer`.
2. Add one entry to `SERVERS` in `lib/mcp/registry.ts`.

That’s it — the dashboard, gateway, and assistant all read from the registry.

---

## ☁️ Deploying to Vercel

1. Push this repo to GitHub and import it in Vercel.
2. Set environment variables: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, and `MCP_MODE=inproc`
   (serverless functions can’t spawn the stdio child processes, so the gateway runs the same
   tool logic in-process; `MCP_MODE` is auto-forced to `inproc` when `VERCEL` is set).
3. Deploy. Update the demo link at the top of this README.

---

## 📝 Notes

- The campus data (`data.json` files) is realistic **mock data** so the project runs anywhere
  without access to real campus systems. Swapping a server to a real backend means editing only
  that server’s `tools.ts` — nothing else changes.
- Dates in the seed data are set around **June 2026** so “today / this week” queries return
  sensible results during a demo.
