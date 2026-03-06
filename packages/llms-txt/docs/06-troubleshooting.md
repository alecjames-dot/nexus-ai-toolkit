# Common Errors & Troubleshooting

## RPC Connection Issues

### Error: `ECONNREFUSED` or `ETIMEDOUT`

**Cause**: Cannot reach the RPC endpoint.

**Fix**:
1. Check connectivity: `curl https://testnet.rpc.nexus.xyz`
2. Verify the URL is exactly `https://testnet.rpc.nexus.xyz`
3. Ensure port 443 is open if behind a firewall

### Error: `Too Many Requests` (429)

**Cause**: Rate limit exceeded on the public RPC.

**Fix**: Add exponential backoff between retries. Cache read results where possible.

## Gas Estimation Failures

### Error: `execution reverted` during gas estimation

**Cause**: The transaction would revert. Gas estimation simulates execution.

**Fix**:
1. Verify input parameters and addresses
2. Check the caller has sufficient NEX balance
3. Check contract preconditions (access control, state invariants)
4. Use `cast call` to see the revert reason:

```bash
cast call 0xCONTRACT "functionName()(returnType)" \
  --rpc-url https://testnet.rpc.nexus.xyz \
  --from 0xYOUR_ADDRESS
```

### Error: `intrinsic gas too low`

**Fix**: Remove any manually set `gasLimit` and let the library estimate it.

## Chain ID Mismatches

### Error: `Invalid chain ID` or transactions fail silently

**Cause**: Wallet or config is set to the wrong chain.

**Fix**: Set chain ID to `3945` everywhere:
- MetaMask: Network Settings → Chain ID → 3945
- ethers.js: `new JsonRpcProvider(url, { chainId: 3945 })`
- viem: `id: 3945` in chain config
- Hardhat: `chainId: 3945` in network config
- Foundry `cast`: `--chain-id 3945`

## Insufficient Balance

### Error: `insufficient funds for intrinsic transaction cost`

**Fix**: Get testnet NEX:
- https://faucet.nexus.xyz
- https://faucets.alchemy.com/faucets/nexus-testnet
- MCP tool: `request_testnet_funds({ address: "0x..." })`

Check balance: `cast balance 0xYOUR_ADDRESS --rpc-url https://testnet.rpc.nexus.xyz`

## Contract Verification Failures

### Error: Verification fails on Blockscout

**Fix**:
1. Wait 1–2 minutes after deployment for the explorer to index the contract
2. Ensure compiler version and optimizer settings match exactly what was used to compile
3. Use the Blockscout API endpoint: `https://nexus.testnet.blockscout.com/api`
4. For Foundry, use `--verifier blockscout` flag explicitly:

```bash
forge verify-contract 0xCONTRACT src/Contract.sol:Contract \
  --verifier blockscout \
  --verifier-url https://nexus.testnet.blockscout.com/api \
  --chain-id 3945
```

5. If using imports, flatten first: `forge flatten src/Contract.sol > flat.sol`

## Nonce Errors

### Error: `nonce too low` or `replacement transaction underpriced`

**Fix**:
```typescript
const nonce = await provider.getTransactionCount(address, 'pending');
await wallet.sendTransaction({ to, value, nonce });
```

## NexusEVM vs Nexus zkVM Confusion

Nexus has two separate virtual machines:

| | NexusEVM | Nexus zkVM |
|---|---|---|
| Purpose | Smart contracts (Solidity/Vyper) | Provable computation (Rust) |
| Language | Solidity, Vyper | Rust |
| Status | Production-ready (testnet) | Experimental |
| Developer use | Deploy contracts here | Generate ZK proofs here |

If you're writing Solidity contracts, you are using NexusEVM. The Nexus zkVM is a separate system for generating zero-knowledge proofs of Rust program execution.

## Dual-Block Architecture Notes

NexusEVM blocks are produced every 4–10 NexusCore blocks (each 50–100 ms), giving sub-second EVM block times. This means:

- Transaction confirmation is faster than Ethereum (~12s) or most L2s
- Do not set unnecessarily long polling intervals in your tooling
- `eth_blockNumber` reflects EVM block height, not Core block height
