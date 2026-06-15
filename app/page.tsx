import DashboardView from "@/components/DashboardView";

export default function Home() {
  return (
    <div className="shell">
      <DashboardView />
      <footer className="footer">
        Independent MCP servers for <code>library</code>, <code>cafeteria</code>, <code>events</code>,
        and <code>academics</code> — no central database. The AI assistant queries each source live.
      </footer>
    </div>
  );
}
