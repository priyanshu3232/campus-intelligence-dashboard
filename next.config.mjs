/** @type {import('next').NextConfig} */
const nextConfig = {
  // The MCP client manager spawns MCP servers as child processes (stdio transport)
  // and uses the official @modelcontextprotocol/sdk on the server side only.
  // Keep these as runtime externals so Next doesn't try to bundle the server SDK.
  serverExternalPackages: ["@modelcontextprotocol/sdk", "tsx"],
};

export default nextConfig;
