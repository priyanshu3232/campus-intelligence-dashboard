import { startStdioServer } from "../_shared/create-server";
import { tools } from "./tools";

startStdioServer({ name: "campus-academics", version: "1.0.0", tools }).catch((err) => {
  console.error("[mcp:campus-academics] fatal:", err);
  process.exit(1);
});
