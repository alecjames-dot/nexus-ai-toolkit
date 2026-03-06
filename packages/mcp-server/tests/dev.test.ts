/**
 * Unit tests for developer utility tools.
 */

import { describe, it, expect, vi } from 'vitest';
import type { PublicClient } from 'viem';
import { estimateGas, requestTestnetFunds } from '../src/tools/dev.js';
import type { NexusConfig } from '../src/config.js';

const MOCK_CONFIG: NexusConfig = {
  rpcUrl: 'https://testnet.rpc.nexus.xyz',
  chainId: 3945,
  chainName: 'Nexus Testnet',
  nativeToken: 'NEX',
  explorerUrl: 'https://testnet.explorer.nexus.xyz',
  privateKey: undefined,
};

const VALID_ADDRESS = '0x1234567890123456789012345678901234567890';

function mockPublicClient(overrides: Partial<PublicClient> = {}): PublicClient {
  return {
    estimateGas: vi.fn().mockResolvedValue(BigInt(21000)),
    getGasPrice: vi.fn().mockResolvedValue(BigInt('1000000000')),
    ...overrides,
  } as unknown as PublicClient;
}

describe('estimateGas', () => {
  it('returns gas estimate for a valid address', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await estimateGas(client, MOCK_CONFIG, VALID_ADDRESS));
    expect(result.gasEstimate).toBe('21000');
    expect(result.gasPriceGwei).toBeDefined();
    expect(result.chainId).toBe(3945);
  });

  it('returns INVALID_ADDRESS for bad address', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await estimateGas(client, MOCK_CONFIG, 'bad-address'));
    expect(result.error.code).toBe('INVALID_ADDRESS');
  });

  it('returns error when estimation fails due to revert', async () => {
    const client = mockPublicClient({
      estimateGas: vi.fn().mockRejectedValue(new Error('execution reverted')),
    });
    const result = JSON.parse(await estimateGas(client, MOCK_CONFIG, VALID_ADDRESS));
    expect(result.error).toBeDefined();
  });
});

describe('requestTestnetFunds', () => {
  it('returns INVALID_ADDRESS for bad address', async () => {
    const result = JSON.parse(await requestTestnetFunds('not-an-address'));
    expect(result.error.code).toBe('INVALID_ADDRESS');
  });

  it('returns FAUCET_ERROR when fetch fails', async () => {
    // Mock global fetch to simulate network failure
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));

    const result = JSON.parse(await requestTestnetFunds(VALID_ADDRESS));
    expect(result.error.code).toBe('FAUCET_ERROR');
    expect(result.error.suggestion).toContain('faucet.nexus.xyz');

    globalThis.fetch = originalFetch;
  });

  it('handles faucet HTTP error response', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      text: () => Promise.resolve(JSON.stringify({ message: 'Rate limit exceeded' })),
    } as unknown as Response);

    const result = JSON.parse(await requestTestnetFunds(VALID_ADDRESS));
    expect(result.error.code).toBe('FAUCET_ERROR');
    expect(result.error.message).toContain('429');

    globalThis.fetch = originalFetch;
  });
});
