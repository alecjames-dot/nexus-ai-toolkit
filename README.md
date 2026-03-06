# Nexus AI Toolkit

AI developer tooling for the Nexus EVM-compatible Layer 1 blockchain. This monorepo contains three packages that help AI assistants and developers work with Nexus.

## Packages

| Package | Description |
|---|---|
| [`packages/llms-txt`](./packages/llms-txt) | Build script that generates `llms.txt` and `llms-full.txt` for AI context |
| [`packages/mcp-server`](./packages/mcp-server) | MCP server exposing Nexus blockchain operations as tools |
| [`packages/claude-skill`](./packages/claude-skill) | Claude Code skill with project templates and deployment guides |

## Testnet Configuration

| Property | Value |
|---|---|
| Chain ID | 3945 |
| Native Token | NEX |
| RPC (HTTP) | `https://testnet.rpc.nexus.xyz` |
| RPC (WebSocket) | `wss://testnet.rpc.nexus.xyz` |
| Explorer | `https://testnet.explorer.nexus.xyz` |
| Faucet | `https://faucet.nexus.xyz` |

## Quickstart

```bash
# Install all dependencies
npm install

# Build all packages
npm run build

# Run all tests
npm run test
```

## License

MIT
