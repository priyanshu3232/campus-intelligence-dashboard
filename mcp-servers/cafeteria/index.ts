import { startStdioServer } from "../_shared/create-server";
import { tools } from "./tools";

startStdioServer({ name: "campus-cafeteria", version: "1.0.0", tools }).catch((err) => {
  console.error("[mcp:campus-cafeteria] fatal:", err);
  process.exit(1);
});
