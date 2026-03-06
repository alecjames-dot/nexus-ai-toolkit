/**
 * Unit tests for read tools — all RPC calls are mocked.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PublicClient } from 'viem';
import {
  getBalance,
  getTokenBalance,
  getTransaction,
  getTransactionReceipt,
  getBlock,
  getChainInfo,
  readContract,
  searchDocs,
} from '../src/tools/read.js';
import type { NexusConfig } from '../src/config.js';

const MOCK_CONFIG: NexusConfig = {
  rpcUrl: 'https://testnet.rpc.nexus.xyz',
  chainId: 3945,
  chainName: 'Nexus Testnet',
  nativeToken: 'NEX',
  explorerUrl: 'https://testnet.explorer.nexus.xyz',
  privateKey: undefined,
};

function mockClient(overrides: Partial<PublicClient> = {}): PublicClient {
  return {
    getBalance: vi.fn(),
    readContract: vi.fn(),
    getTransaction: vi.fn(),
    getTransactionReceipt: vi.fn(),
    getBlock: vi.fn(),
    getBlockNumber: vi.fn(),
    getGasPrice: vi.fn(),
    getChainId: vi.fn(),
    estimateGas: vi.fn(),
    simulateContract: vi.fn(),
    ...overrides,
  } as unknown as PublicClient;
}

describe('getBalance', () => {
  it('returns structured balance for a valid address', async () => {
    const client = mockClient({
      getBalance: vi.fn().mockResolvedValue(BigInt('500000000000000000')), // 0.5 NEX
    });

    const result = JSON.parse(await getBalance(client, '0x1234567890123456789012345678901234567890'));
    expect(result.balanceNEX).toBe('0.500000');
    expect(result.balanceWei).toBe('500000000000000000');
    expect(result.address).toBe('0x1234567890123456789012345678901234567890');
  });

  it('returns INVALID_ADDRESS error for a bad address', async () => {
    const client = mockClient();
    const result = JSON.parse(await getBalance(client, 'not-an-address'));
    expect(result.error.code).toBe('INVALID_ADDRESS');
  });

  it('returns RPC_ERROR when the provider throws', async () => {
    const client = mockClient({
      getBalance: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    });
    const result = JSON.parse(await getBalance(client, '0x1234567890123456789012345678901234567890'));
    expect(result.error.code).toBe('RPC_ERROR');
    expect(result.error.suggestion).toContain('NEXUS_RPC_URL');
  });
});

describe('getTransaction', () => {
  const VALID_HASH = '0x' + 'a'.repeat(64);

  it('returns transaction details for a valid hash', async () => {
    const mockTx = { hash: VALID_HASH, from: '0x1234567890123456789012345678901234567890', to: '0x0987654321098765432109876543210987654321', value: BigInt(0) };
    const client = mockClient({ getTransaction: vi.fn().mockResolvedValue(mockTx) });

    const result = JSON.parse(await getTransaction(client, VALID_HASH));
    expect(result.hash).toBe(VALID_HASH);
  });

  it('returns INVALID_HASH for a bad hash', async () => {
    const client = mockClient();
    const result = JSON.parse(await getTransaction(client, 'bad-hash'));
    expect(result.error.code).toBe('INVALID_HASH');
  });

  it('returns NOT_FOUND when transaction is null', async () => {
    const client = mockClient({ getTransaction: vi.fn().mockResolvedValue(null) });
    const result = JSON.parse(await getTransaction(client, VALID_HASH));
    expect(result.error.code).toBe('NOT_FOUND');
  });
});

describe('getBlock', () => {
  it('fetches "latest" block', async () => {
    const mockBlock = { number: BigInt(100), hash: '0x' + 'b'.repeat(64), transactions: [] };
    const client = mockClient({ getBlock: vi.fn().mockResolvedValue(mockBlock) });

    const result = JSON.parse(await getBlock(client, 'latest'));
    expect(result.number).toBe('100');
  });

  it('fetches block by number', async () => {
    const mockBlock = { number: BigInt(42), hash: '0x' + 'c'.repeat(64), transactions: [] };
    const client = mockClient({ getBlock: vi.fn().mockResolvedValue(mockBlock) });

    const result = JSON.parse(await getBlock(client, 42));
    expect(result.number).toBe('42');
  });
});

describe('getChainInfo', () => {
  it('returns chain details', async () => {
    const client = mockClient({
      getBlockNumber: vi.fn().mockResolvedValue(BigInt(999)),
      getGasPrice: vi.fn().mockResolvedValue(BigInt('1000000000')), // 1 gwei
      getChainId: vi.fn().mockResolvedValue(3945),
    });

    const result = JSON.parse(await getChainInfo(client, MOCK_CONFIG));
    expect(result.chainId).toBe('3945');
    expect(result.latestBlock).toBe('999');
    expect(result.nativeToken).toBe('NEX');
  });
});

describe('readContract', () => {
  it('returns contract read result', async () => {
    const client = mockClient({
      readContract: vi.fn().mockResolvedValue(BigInt(42)),
    });

    const abi = JSON.stringify([{ type: 'function', name: 'count', inputs: [], outputs: [{ type: 'uint256' }], stateMutability: 'view' }]);
    const result = JSON.parse(await readContract(client, '0x1234567890123456789012345678901234567890', abi, 'count'));
    expect(result.result).toBe('42');
  });

  it('returns INVALID_ADDRESS for bad contract address', async () => {
    const client = mockClient();
    const result = JSON.parse(await readContract(client, 'bad', '[]', 'count'));
    expect(result.error.code).toBe('INVALID_ADDRESS');
  });

  it('returns INVALID_ABI for bad ABI', async () => {
    const client = mockClient();
    const result = JSON.parse(await readContract(client, '0x1234567890123456789012345678901234567890', 'not-json', 'count'));
    expect(result.error.code).toBe('INVALID_ABI');
  });
});

describe('searchDocs', () => {
  const SAMPLE_DOCS = `
# Nexus Developer Documentation

## Chain Overview
Nexus is an EVM-compatible blockchain with chain ID 3945.

## RPC Endpoints
The testnet RPC URL is https://testnet.rpc.nexus.xyz

## Gas Estimation
Use eth_estimateGas for gas estimation.

## Deploy Contract
Use hardhat or foundry to deploy contracts.
  `.trim();

  it('finds matches for a simple query', () => {
    const result = JSON.parse(searchDocs(SAMPLE_DOCS, 'gas estimation'));
    expect(result.matchCount).toBeGreaterThan(0);
    expect(result.snippets.some((s: string) => s.toLowerCase().includes('gas'))).toBe(true);
  });

  it('returns results for partial query match', () => {
    const result = JSON.parse(searchDocs(SAMPLE_DOCS, 'deploy'));
    expect(result.matchCount).toBeGreaterThan(0);
  });

  it('returns empty snippets for no match', () => {
    const result = JSON.parse(searchDocs(SAMPLE_DOCS, 'quantum teleportation protocol'));
    expect(result.snippets.length).toBe(0);
  });
});
