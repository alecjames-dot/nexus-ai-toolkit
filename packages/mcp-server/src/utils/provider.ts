/**
 * provider.ts — viem client setup for Nexus
 */

import {
  createPublicClient,
  createWalletClient,
  http,
  type PublicClient,
  type WalletClient,
  type Transport,
  type Chain,
  type Account,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import type { NexusConfig } from '../config.js';

export function buildChain(config: NexusConfig): Chain {
  return {
    id: config.chainId,
    name: config.chainName,
    nativeCurrency: { name: config.nativeToken, symbol: config.nativeToken, decimals: 18 },
    rpcUrls: {
      default: { http: [config.rpcUrl] },
    },
    blockExplorers: {
      default: { name: 'Nexus Explorer', url: config.explorerUrl },
    },
    testnet: true,
  } as const;
}

export function buildPublicClient(config: NexusConfig): PublicClient {
  const chain = buildChain(config);
  return createPublicClient({
    chain,
    transport: http(config.rpcUrl),
  });
}

export function buildWalletClient(config: NexusConfig): WalletClient<Transport, Chain, Account> {
  if (!config.privateKey) {
    throw new Error('NEXUS_PRIVATE_KEY is required for write operations');
  }
  const account = privateKeyToAccount(config.privateKey);
  const chain = buildChain(config);
  return createWalletClient({
    account,
    chain,
    transport: http(config.rpcUrl),
  }) as WalletClient<Transport, Chain, Account>;
}

export function getAccountAddress(config: NexusConfig): `0x${string}` {
  if (!config.privateKey) {
    throw new Error('NEXUS_PRIVATE_KEY is required to derive account address');
  }
  return privateKeyToAccount(config.privateKey).address;
}
