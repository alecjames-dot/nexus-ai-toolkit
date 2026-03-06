#!/usr/bin/env node
/**
 * index.ts — Nexus MCP Server entry point
 *
 * Supports:
 *   - stdio transport (default, for Claude Code and Claude Desktop)
 *   - SSE transport (set NEXUS_MCP_TRANSPORT=sse and NEXUS_MCP_PORT=3000)
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type Tool,
} from '@modelcontextprotocol/sdk/types.js';
import * as fs from 'fs';
import * as path from 'path';

import { loadConfig } from './config.js';
import { buildPublicClient } from './utils/provider.js';
import { makeError } from './utils/errors.js';

// Read tools
import {
  getBalance,
  getTokenBalance,
  getTransaction,
  getTransactionReceipt,
  getBlock,
  getChainInfo,
  readContract,
  searchDocs,
} from './tools/read.js';

// Write tools
import {
  sendTransaction,
  deployContract,
  writeContract,
} from './tools/write.js';

// Dev tools
import {
  compileSolidity,
  estimateGas,
  requestTestnetFunds,
} from './tools/dev.js';

// ---------------------------------------------------------------------------
// Load llms-full.txt for search_docs
// ---------------------------------------------------------------------------

function loadLlmsFullTxt(): string {
  const candidates = [
    path.resolve(__dirname, '../../llms-txt/public/llms-full.txt'),
    path.resolve(process.cwd(), 'llms-full.txt'),
    path.resolve(process.cwd(), 'public/llms-full.txt'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return fs.readFileSync(candidate, 'utf-8');
    }
  }

  return '# Nexus Documentation\n\nllms-full.txt not found. Run `npm run build:llms` in the llms-txt package first.';
}

// ---------------------------------------------------------------------------
// Tool definitions
// ---------------------------------------------------------------------------

const TOOLS: Tool[] = [
  // Read tools
  {
    name: 'get_balance',
    description: 'Get the native NEX balance of an address on Nexus Testnet',
    inputSchema: {
      type: 'object' as const,
      properties: {
        address: { type: 'string', description: 'Ethereum address (0x-prefixed)' },
      },
      required: ['address'],
    },
  },
  {
    name: 'get_token_balance',
    description: 'Get the ERC-20 token balance of an address',
    inputSchema: {
      type: 'object' as const,
      properties: {
        address: { type: 'string', description: 'Wallet address to check' },
        tokenAddress: { type: 'string', description: 'ERC-20 token contract address' },
      },
      required: ['address', 'tokenAddress'],
    },
  },
  {
    name: 'get_transaction',
    description: 'Fetch transaction details by hash',
    inputSchema: {
      type: 'object' as const,
      properties: {
        txHash: { type: 'string', description: 'Transaction hash (0x-prefixed 66-char hex)' },
      },
      required: ['txHash'],
    },
  },
  {
    name: 'get_transaction_receipt',
    description: 'Fetch transaction receipt by hash (includes status, gas used, logs)',
    inputSchema: {
      type: 'object' as const,
      properties: {
        txHash: { type: 'string', description: 'Transaction hash' },
      },
      required: ['txHash'],
    },
  },
  {
    name: 'get_block',
    description: 'Get a block by number or "latest"',
    inputSchema: {
      type: 'object' as const,
      properties: {
        blockIdentifier: {
          description: 'Block number (integer or string) or "latest" / "earliest" / "pending"',
          oneOf: [{ type: 'string' }, { type: 'number' }],
        },
      },
      required: ['blockIdentifier'],
    },
  },
  {
    name: 'get_chain_info',
    description: 'Get Nexus chain info: chain ID, latest block number, gas price',
    inputSchema: {
      type: 'object' as const,
      properties: {},
      required: [],
    },
  },
  {
    name: 'read_contract',
    description: 'Call a read-only (view/pure) contract function',
    inputSchema: {
      type: 'object' as const,
      properties: {
        contractAddress: { type: 'string', description: 'Contract address' },
        abi: { type: 'string', description: 'Contract ABI as JSON string (full ABI array or human-readable array)' },
        functionName: { type: 'string', description: 'Function name to call' },
        args: { type: 'array', description: 'Function arguments (optional)', items: {} },
      },
      required: ['contractAddress', 'abi', 'functionName'],
    },
  },
  {
    name: 'search_docs',
    description: 'Search Nexus developer documentation',
    inputSchema: {
      type: 'object' as const,
      properties: {
        query: { type: 'string', description: 'Search query (e.g. "deploy contract", "gas estimation", "chain ID")' },
      },
      required: ['query'],
    },
  },

  // Write tools
  {
    name: 'send_transaction',
    description: 'Send NEX to an address. Runs dry-run by default — pass dryRun: false to execute.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        to: { type: 'string', description: 'Recipient address' },
        value: { type: 'string', description: 'Amount in NEX (e.g. "0.1")' },
        dryRun: { type: 'boolean', description: 'If true (default), only estimate — do not send', default: true },
      },
      required: ['to', 'value'],
    },
  },
  {
    name: 'deploy_contract',
    description: 'Deploy a compiled contract. Runs dry-run by default — pass dryRun: false to deploy.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        abi: { type: 'string', description: 'Contract ABI as JSON string' },
        bytecode: { type: 'string', description: 'Compiled contract bytecode (hex, with or without 0x prefix)' },
        constructorArgs: { type: 'array', description: 'Constructor arguments (optional)', items: {} },
        dryRun: { type: 'boolean', description: 'If true (default), validate but do not deploy', default: true },
      },
      required: ['abi', 'bytecode'],
    },
  },
  {
    name: 'write_contract',
    description: 'Call a state-changing contract function. Simulates first, then sends if dryRun: false.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        contractAddress: { type: 'string', description: 'Contract address' },
        abi: { type: 'string', description: 'Contract ABI as JSON string' },
        functionName: { type: 'string', description: 'Function name to call' },
        args: { type: 'array', description: 'Function arguments', items: {} },
        value: { type: 'string', description: 'NEX value to send with the call (optional, e.g. "0.01")' },
        dryRun: { type: 'boolean', description: 'If true (default), simulate only — do not send', default: true },
      },
      required: ['contractAddress', 'abi', 'functionName'],
    },
  },

  // Dev tools
  {
    name: 'compile_solidity',
    description: 'Compile a Solidity source string and return ABI + bytecode',
    inputSchema: {
      type: 'object' as const,
      properties: {
        source: { type: 'string', description: 'Complete Solidity source code' },
        contractName: { type: 'string', description: 'Name of the contract to extract from the compiled output' },
      },
      required: ['source', 'contractName'],
    },
  },
  {
    name: 'estimate_gas',
    description: 'Estimate gas for a transaction',
    inputSchema: {
      type: 'object' as const,
      properties: {
        to: { type: 'string', description: 'Target address' },
        data: { type: 'string', description: 'Calldata (hex, optional)' },
        value: { type: 'string', description: 'NEX value to send (optional, e.g. "0.1")' },
      },
      required: ['to'],
    },
  },
  {
    name: 'request_testnet_funds',
    description: 'Request testnet NEX from the Nexus faucet',
    inputSchema: {
      type: 'object' as const,
      properties: {
        address: { type: 'string', description: 'Wallet address to receive testnet NEX' },
      },
      required: ['address'],
    },
  },
];

// ---------------------------------------------------------------------------
// Server setup
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const config = loadConfig();
  const publicClient = buildPublicClient(config);
  const llmsFullTxt = loadLlmsFullTxt();

  const server = new Server(
    { name: 'nexus-mcp-server', version: '0.1.0' },
    { capabilities: { tools: {} } }
  );

  // List tools handler
  server.setRequestHandler(ListToolsRequestSchema, () => {
    return { tools: TOOLS };
  });

  // Call tool handler
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;

    const respond = (content: string) => ({
      content: [{ type: 'text' as const, text: content }],
    });

    try {
      switch (name) {
        // --- Read ---
        case 'get_balance':
          return respond(await getBalance(publicClient, String(args['address'] ?? '')));

        case 'get_token_balance':
          return respond(await getTokenBalance(
            publicClient,
            String(args['address'] ?? ''),
            String(args['tokenAddress'] ?? '')
          ));

        case 'get_transaction':
          return respond(await getTransaction(publicClient, String(args['txHash'] ?? '')));

        case 'get_transaction_receipt':
          return respond(await getTransactionReceipt(publicClient, String(args['txHash'] ?? '')));

        case 'get_block': {
          const id = args['blockIdentifier'];
          return respond(await getBlock(
            publicClient,
            typeof id === 'number' ? id : String(id ?? 'latest')
          ));
        }

        case 'get_chain_info':
          return respond(await getChainInfo(publicClient, config));

        case 'read_contract':
          return respond(await readContract(
            publicClient,
            String(args['contractAddress'] ?? ''),
            String(args['abi'] ?? '[]'),
            String(args['functionName'] ?? ''),
            Array.isArray(args['args']) ? args['args'] : []
          ));

        case 'search_docs':
          return respond(searchDocs(llmsFullTxt, String(args['query'] ?? '')));

        // --- Write ---
        case 'send_transaction':
          return respond(await sendTransaction(
            publicClient,
            config,
            String(args['to'] ?? ''),
            String(args['value'] ?? '0'),
            args['dryRun'] !== false
          ));

        case 'deploy_contract':
          return respond(await deployContract(
            publicClient,
            config,
            String(args['abi'] ?? '[]'),
            String(args['bytecode'] ?? ''),
            Array.isArray(args['constructorArgs']) ? args['constructorArgs'] : [],
            args['dryRun'] !== false
          ));

        case 'write_contract':
          return respond(await writeContract(
            publicClient,
            config,
            String(args['contractAddress'] ?? ''),
            String(args['abi'] ?? '[]'),
            String(args['functionName'] ?? ''),
            Array.isArray(args['args']) ? args['args'] : [],
            args['value'] ? String(args['value']) : undefined,
            args['dryRun'] !== false
          ));

        // --- Dev ---
        case 'compile_solidity':
          return respond(await compileSolidity(
            String(args['source'] ?? ''),
            String(args['contractName'] ?? '')
          ));

        case 'estimate_gas':
          return respond(await estimateGas(
            publicClient,
            config,
            String(args['to'] ?? ''),
            args['data'] ? String(args['data']) : undefined,
            args['value'] ? String(args['value']) : undefined
          ));

        case 'request_testnet_funds':
          return respond(await requestTestnetFunds(String(args['address'] ?? '')));

        default:
          return respond(JSON.stringify(makeError(
            'UNKNOWN',
            `Unknown tool: ${name}`,
            'Use list_tools to see available tools'
          ), null, 2));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return respond(JSON.stringify({
        error: {
          code: 'UNKNOWN',
          message: `Unexpected error in tool "${name}": ${message}`,
          suggestion: 'Report this issue if it persists',
        },
      }, null, 2));
    }
  });

  // Transport selection
  const transport = process.env['NEXUS_MCP_TRANSPORT'] ?? 'stdio';

  if (transport === 'stdio') {
    const stdioTransport = new StdioServerTransport();
    await server.connect(stdioTransport);
    // Server runs until stdin closes
  } else {
    // SSE transport — requires additional HTTP server setup
    // [TODO: implement SSE transport when @modelcontextprotocol/sdk SSE support is confirmed]
    throw new Error(`Transport "${transport}" is not yet implemented. Use NEXUS_MCP_TRANSPORT=stdio`);
  }
}

main().catch((error) => {
  process.stderr.write(`Fatal error: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
