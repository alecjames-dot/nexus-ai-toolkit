/**
 * Integration test — hits the real Nexus Testnet RPC.
 *
 * Run with: npx vitest run tests/integration.test.ts
 *
 * These tests require network access to https://testnet.rpc.nexus.xyz
 * They are skipped in CI unless NEXUS_INTEGRATION_TESTS=1 is set.
 */

import { describe, it, expect } from 'vitest';
import { loadConfig } from '../src/config.js';
import { buildPublicClient } from '../src/utils/provider.js';
import { getChainInfo, getBlock } from '../src/tools/read.js';

const SKIP = !process.env['NEXUS_INTEGRATION_TESTS'];

describe.skipIf(SKIP)('Integration: Nexus Testnet RPC', () => {
  const config = loadConfig();
  const client = buildPublicClient(config);

  it('get_chain_info returns chain ID 3945', async () => {
    const result = JSON.parse(await getChainInfo(client, config));
    // Should succeed without an error field
    expect(result.error).toBeUndefined();
    expect(result.chainId).toBe('3945');
    expect(result.nativeToken).toBe('NEX');
    expect(Number(result.latestBlock)).toBeGreaterThan(0);
  }, 15_000);

  it('get_block("latest") returns a valid block', async () => {
    const result = JSON.parse(await getBlock(client, 'latest'));
    expect(result.error).toBeUndefined();
    expect(result.number).toBeDefined();
    expect(Number(result.number)).toBeGreaterThan(0);
  }, 15_000);
});

describe.skipIf(!SKIP)('Integration tests are skipped in this environment', () => {
  it('skipped — set NEXUS_INTEGRATION_TESTS=1 to run', () => {
    expect(true).toBe(true);
  });
});
