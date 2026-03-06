/**
 * config.ts — Chain configuration and environment variable loading
 */

export interface NexusConfig {
  readonly rpcUrl: string;
  readonly chainId: number;
  readonly chainName: string;
  readonly nativeToken: string;
  readonly explorerUrl: string;
  readonly privateKey: `0x${string}` | undefined;
}

function loadPrivateKey(): `0x${string}` | undefined {
  const raw = process.env['NEXUS_PRIVATE_KEY'];
  if (!raw) return undefined;
  const key = raw.startsWith('0x') ? raw : `0x${raw}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) {
    throw new Error('NEXUS_PRIVATE_KEY must be a 32-byte hex string (64 hex chars, optionally prefixed with 0x)');
  }
  return key as `0x${string}`;
}

export function loadConfig(): NexusConfig {
  return {
    rpcUrl: process.env['NEXUS_RPC_URL'] ?? 'https://testnet.rpc.nexus.xyz',
    chainId: parseInt(process.env['NEXUS_CHAIN_ID'] ?? '3945', 10),
    chainName: 'Nexus Testnet',
    nativeToken: 'NEX',
    explorerUrl: process.env['NEXUS_EXPLORER_URL'] ?? 'https://testnet.explorer.nexus.xyz',
    privateKey: loadPrivateKey(),
  };
}

export const NEXUS_TESTNET = {
  id: 3945,
  name: 'Nexus Testnet',
  nativeCurrency: { name: 'NEX', symbol: 'NEX', decimals: 18 },
  rpcUrls: {
    default: {
      http: ['https://testnet.rpc.nexus.xyz'] as readonly string[],
      webSocket: ['wss://testnet.rpc.nexus.xyz'] as readonly string[],
    },
  },
  blockExplorers: {
    default: {
      name: 'Nexus Explorer',
      url: 'https://testnet.explorer.nexus.xyz',
    },
  },
  testnet: true,
} as const;
