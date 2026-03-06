# Smart Contract Development on Nexus

## The Execution Environment: NexusEVM

Smart contracts on Nexus run on **NexusEVM** — the Ethereum-compatible execution environment within the Nexus Layer 1. NexusEVM is identical to the standard EVM at the bytecode level:

- Same contract bytecode and gas semantics as Ethereum
- Compatible with standard RPCs and all Ethereum developer tools
- Solidity and Vyper contracts deploy without any modification
- No Nexus-specific contract patterns are required

NexusEVM produces sub-second block confirmations (every 4–10 NexusCore blocks, each 50–100 ms).

## Supported Languages

- **Solidity**: All versions; `^0.8.x` recommended for custom errors, immutables, and overflow protection
- **Vyper**: Fully supported

## EVM Equivalence

Code written for Ethereum mainnet deploys to Nexus without changes. The only Nexus-specific considerations are:

1. **Chain ID**: Always `3945` for testnet — configure this explicitly everywhere
2. **Native token**: Gas is paid in NEX (18 decimals), same mechanics as ETH
3. **Cross-domain calls** (advanced): NexusEVM contracts can invoke NexusCore co-processors via EVM precompiles — see official docs for details

## Hardhat Configuration

```typescript
// hardhat.config.ts
import { HardhatUserConfig } from 'hardhat/config';
import '@nomicfoundation/hardhat-toolbox';
import * as dotenv from 'dotenv';

dotenv.config();

const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.24',
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      evmVersion: 'london',
    },
  },
  networks: {
    nexusTestnet: {
      url: process.env.NEXUS_RPC_URL ?? 'https://testnet.rpc.nexus.xyz',
      chainId: 3945,
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    },
  },
  etherscan: {
    apiKey: {
      nexusTestnet: process.env.NEXUS_EXPLORER_API_KEY ?? 'no-key-required',
    },
    customChains: [
      {
        network: 'nexusTestnet',
        chainId: 3945,
        urls: {
          apiURL: 'https://nexus.testnet.blockscout.com/api',
          browserURL: 'https://nexus.testnet.blockscout.com',
        },
      },
    ],
  },
};

export default config;
```

## Foundry Configuration

```toml
# foundry.toml
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
optimizer = true
optimizer_runs = 200
evm_version = "london"

[rpc_endpoints]
nexus_testnet = "${NEXUS_RPC_URL}"

[etherscan]
nexus_testnet = { key = "${NEXUS_EXPLORER_API_KEY}", url = "https://nexus.testnet.blockscout.com/api" }
```

## Recommended Tooling

- **Hardhat**: Full support — use `@nomicfoundation/hardhat-toolbox`
- **Foundry**: Full support — use `forge` and `cast`
- **OpenZeppelin Contracts v5.x**: Fully compatible
- **ethers.js v6**: Full support
- **viem**: Full support
- **wagmi v2**: Full support

## Example: Simple Counter Contract

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Counter — minimal example for Nexus
contract Counter {
    uint256 private _count;
    address public immutable owner;

    event Incremented(address indexed by, uint256 newCount);
    event Reset(address indexed by);

    error Unauthorized(address caller);

    constructor() {
        owner = msg.sender;
    }

    function increment() external {
        _count += 1;
        emit Incremented(msg.sender, _count);
    }

    function reset() external {
        if (msg.sender != owner) revert Unauthorized(msg.sender);
        _count = 0;
        emit Reset(msg.sender);
    }

    function count() external view returns (uint256) {
        return _count;
    }
}
```
