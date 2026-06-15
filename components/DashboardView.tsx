"use client";

import { useEffect, useState } from "react";
import ChatAssistant from "@/components/ChatAssistant";

interface DashboardData {
  mode: "stdio" | "inproc";
  hasApiKey: boolean;
  servers: { id: string; label: string; description: string; toolCount: number }[];
  totalTools: number;
  cards: {
    cafeteria: { special: any; today: any };
    library: { studyRooms: any };
    events: { upcoming: any };
    academics: { deadlines: any; exams: any };
  };
}

export default function DashboardView() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then(setData)
      .catch((e) => setError(String(e)));
  }, []);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">🎓</div>
          <div>
            <h1>Campus Intelligence</h1>
            <p>One dashboard, many sources — queried live through MCP.</p>
          </div>
        </div>
        <div className="status-row">
          {data ? (
            <>
              <span className="pill">
                <span className="dot" /> {data.servers.length} MCP servers · {data.totalTools} tools
              </span>
              <span className="pill">
                <span className="dot" /> transport: {data.mode}
              </span>
              <span className={`pill ${data.hasApiKey ? "" : "warn"}`}>
                <span className="dot" /> {data.hasApiKey ? "Claude connected" : "keyword fallback"}
              </span>
            </>
          ) : (
            <span className="pill">
              <span className="dot" /> connecting…
            </span>
          )}
        </div>
      </header>

      <div className="layout">
        <main>
          <p className="section-title">Live campus snapshot</p>
          <div className="cards">
            <CafeteriaCard data={data} error={error} />
            <EventsCard data={data} error={error} />
            <LibraryCard data={data} error={error} />
            <AcademicsCard data={data} error={error} />
          </div>
        </main>

        <ChatAssistant />
      </div>
    </>
  );
}

function Loading() {
  return (
    <>
      <div className="skeleton" style={{ width: "80%" }} />
      <div className="skeleton" style={{ width: "60%" }} />
      <div className="skeleton" style={{ width: "70%" }} />
    </>
  );
}

function CafeteriaCard({ data, error }: { data: DashboardData | null; error: string | null }) {
  const c = data?.cards.cafeteria;
  const lunch = c?.today?.menu?.lunch as { name: string; price: number }[] | undefined;
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-icon cafeteria">🍽️</div>
        <div>
          <h3>Cafeteria</h3>
          <span className="src">mcp · campus-cafeteria</span>
        </div>
      </div>
      {!data && !error && <Loading />}
      {c && (
        <>
          {c.special && (
            <div className="special-banner">
              <div className="lbl">Today&apos;s special</div>
              <div className="name">{c.special.name}</div>
              <div className="muted">₹{c.special.price}</div>
            </div>
          )}
          {c.today && <div className="muted" style={{ marginBottom: 8 }}>Menu for {c.today.day}</div>}
          {lunch?.slice(0, 3).map((item) => (
            <div className="row" key={item.name}>
              <span className="label">{item.name}</span>
              <span className="value">₹{item.price}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function EventsCard({ data, error }: { data: DashboardData | null; error: string | null }) {
  const ev = data?.cards.events?.upcoming;
  const events = ev?.events as { title: string; date: string; time: string; location: string }[] | undefined;
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-icon events">📅</div>
        <div>
          <h3>Events {ev ? <span className="tag indigo">{ev.count} upcoming</span> : null}</h3>
          <span className="src">mcp · campus-events</span>
        </div>
      </div>
      {!data && !error && <Loading />}
      {events?.slice(0, 4).map((e) => (
        <div className="row" key={e.title}>
          <span className="label">
            {e.title}
            <br />
            <span className="muted">{e.location}</span>
          </span>
          <span className="value">
            {e.date.slice(5)}
            <br />
            <span className="muted">{e.time}</span>
          </span>
        </div>
      ))}
      {events && events.length === 0 && <div className="muted">No events in the next 7 days.</div>}
    </div>
  );
}

function LibraryCard({ data, error }: { data: DashboardData | null; error: string | null }) {
  const lib = data?.cards.library?.studyRooms;
  const rooms = lib?.rooms as { id: string; floor: number; capacity: number; freeSlots: string[] }[] | undefined;
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-icon library">📚</div>
        <div>
          <h3>Library {lib ? <span className="tag green">{lib.availableRooms} rooms free</span> : null}</h3>
          <span className="src">mcp · campus-library</span>
        </div>
      </div>
      {!data && !error && <Loading />}
      {rooms?.slice(0, 4).map((r) => (
        <div className="row" key={r.id}>
          <span className="label">
            Study room {r.id} <span className="muted">· floor {r.floor} · seats {r.capacity}</span>
          </span>
          <span className="value">
            <span className="tag green">{r.freeSlots[0]}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function AcademicsCard({ data, error }: { data: DashboardData | null; error: string | null }) {
  const ac = data?.cards.academics;
  const deadlines = ac?.deadlines?.deadlines as { title: string; date: string; category: string }[] | undefined;
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-icon academics">🎓</div>
        <div>
          <h3>Academics</h3>
          <span className="src">mcp · campus-academics</span>
        </div>
      </div>
      {!data && !error && <Loading />}
      {deadlines?.slice(0, 4).map((d) => (
        <div className="row" key={d.title}>
          <span className="label">
            {d.title} <br />
            <span className="tag amber">{d.category}</span>
          </span>
          <span className="value">{d.date.slice(5)}</span>
        </div>
      ))}
      {deadlines && deadlines.length === 0 && <div className="muted">No upcoming deadlines.</div>}
    </div>
  );
}
