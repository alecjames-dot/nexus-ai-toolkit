/**
 * Unit tests for write tools — all RPC calls are mocked.
 */

import { describe, it, expect, vi } from 'vitest';
import type { PublicClient } from 'viem';
import {
  sendTransaction,
  deployContract,
  writeContract,
} from '../src/tools/write.js';
import type { NexusConfig } from '../src/config.js';

const CONFIG_WITHOUT_KEY: NexusConfig = {
  rpcUrl: 'https://testnet.rpc.nexus.xyz',
  chainId: 3945,
  chainName: 'Nexus Testnet',
  nativeToken: 'NEX',
  explorerUrl: 'https://testnet.explorer.nexus.xyz',
  privateKey: undefined,
};

const CONFIG_WITH_KEY: NexusConfig = {
  ...CONFIG_WITHOUT_KEY,
  privateKey: ('0x' + 'a'.repeat(64)) as `0x${string}`,
};

const VALID_ADDRESS = '0x1234567890123456789012345678901234567890';

function mockPublicClient(overrides: Partial<PublicClient> = {}): PublicClient {
  return {
    estimateGas: vi.fn().mockResolvedValue(BigInt(21000)),
    getGasPrice: vi.fn().mockResolvedValue(BigInt('1000000000')),
    simulateContract: vi.fn().mockResolvedValue({ result: undefined }),
    waitForTransactionReceipt: vi.fn().mockResolvedValue({
      contractAddress: VALID_ADDRESS,
      status: 'success',
      gasUsed: BigInt(500000),
    }),
    ...overrides,
  } as unknown as PublicClient;
}

describe('sendTransaction', () => {
  it('returns dry-run estimate without sending', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await sendTransaction(client, CONFIG_WITHOUT_KEY, VALID_ADDRESS, '0.1', true));

    expect(result.dryRun).toBe(true);
    expect(result.to).toBe(VALID_ADDRESS);
    expect(result.valueNEX).toBe('0.1');
    expect(result.estimatedGas).toBe('21000');
    expect(result.message).toContain('dryRun: false');
  });

  it('returns INVALID_ADDRESS error for bad address', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await sendTransaction(client, CONFIG_WITHOUT_KEY, 'bad-addr', '0.1', true));
    expect(result.error.code).toBe('INVALID_ADDRESS');
  });

  it('returns MISSING_PRIVATE_KEY when dryRun: false and no key', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await sendTransaction(client, CONFIG_WITHOUT_KEY, VALID_ADDRESS, '0.1', false));
    expect(result.error.code).toBe('MISSING_PRIVATE_KEY');
  });

  it('returns RPC_ERROR when gas estimation fails', async () => {
    const client = mockPublicClient({
      estimateGas: vi.fn().mockRejectedValue(new Error('execution reverted')),
    });
    const result = JSON.parse(await sendTransaction(client, CONFIG_WITHOUT_KEY, VALID_ADDRESS, '0.1', true));
    expect(result.error.code).toBe('TRANSACTION_REVERTED');
  });
});

describe('deployContract', () => {
  const VALID_ABI = JSON.stringify([{ type: 'constructor', inputs: [], stateMutability: 'nonpayable' }]);
  const VALID_BYTECODE = '0x' + '60'.repeat(100);

  it('validates ABI and bytecode in dry-run mode', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await deployContract(client, CONFIG_WITHOUT_KEY, VALID_ABI, VALID_BYTECODE, [], true));
    expect(result.dryRun).toBe(true);
    expect(result.abiEntries).toBe(1);
  });

  it('returns INVALID_ABI for bad ABI JSON', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await deployContract(client, CONFIG_WITHOUT_KEY, 'not-json', VALID_BYTECODE, [], true));
    expect(result.error.code).toBe('INVALID_ABI');
  });

  it('returns MISSING_PRIVATE_KEY when deploying without key', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await deployContract(client, CONFIG_WITHOUT_KEY, VALID_ABI, VALID_BYTECODE, [], false));
    expect(result.error.code).toBe('MISSING_PRIVATE_KEY');
  });
});

describe('writeContract', () => {
  const VALID_ABI = JSON.stringify([{
    type: 'function',
    name: 'increment',
    inputs: [],
    outputs: [],
    stateMutability: 'nonpayable',
  }]);

  it('simulates successfully in dry-run mode', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await writeContract(
      client, CONFIG_WITHOUT_KEY, VALID_ADDRESS, VALID_ABI, 'increment', [], undefined, true
    ));
    expect(result.dryRun).toBe(true);
    expect(result.functionName).toBe('increment');
    expect(result.message).toContain('dryRun: false');
  });

  it('returns INVALID_ADDRESS for bad address', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await writeContract(
      client, CONFIG_WITHOUT_KEY, 'bad', VALID_ABI, 'increment', [], undefined, true
    ));
    expect(result.error.code).toBe('INVALID_ADDRESS');
  });

  it('returns TRANSACTION_REVERTED when simulation fails', async () => {
    const client = mockPublicClient({
      simulateContract: vi.fn().mockRejectedValue(new Error('execution reverted: Unauthorized')),
    });
    const result = JSON.parse(await writeContract(
      client, CONFIG_WITH_KEY, VALID_ADDRESS, VALID_ABI, 'increment', [], undefined, true
    ));
    expect(result.error.code).toBe('TRANSACTION_REVERTED');
  });

  it('returns MISSING_PRIVATE_KEY when writing without key', async () => {
    const client = mockPublicClient();
    const result = JSON.parse(await writeContract(
      client, CONFIG_WITHOUT_KEY, VALID_ADDRESS, VALID_ABI, 'increment', [], undefined, false
    ));
    expect(result.error.code).toBe('MISSING_PRIVATE_KEY');
  });
});
