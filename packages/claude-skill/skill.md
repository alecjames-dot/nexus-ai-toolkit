# Nexus Development Skill

This skill teaches you how to build, test, and deploy smart contracts on the Nexus EVM-compatible blockchain.

## Chain Configuration

When the user wants to develop on Nexus, use these settings:

- **Testnet RPC**: https://testnet.rpc.nexus.xyz
- **Chain ID**: 3945
- **Native Token**: NEX (18 decimals)
- **Explorer**: https://testnet.explorer.nexus.xyz
- **Faucet**: https://faucet.nexus.xyz
- **WebSocket RPC**: wss://testnet.rpc.nexus.xyz

Nexus is fully EVM-compatible. All standard Ethereum tooling (Hardhat, Foundry, ethers.js, viem, wagmi) works without modification — you only need to configure the RPC URL and chain ID.

---

## Project Setup

### When the user says "create a new Nexus project", "nexus init", or asks to scaffold a project:

1. Ask if they prefer **Hardhat** or **Foundry** (if not already specified)
2. Scaffold the project using the appropriate template below
3. Run `npm install` (Hardhat) or `forge install` (Foundry)
4. Create `.env` from `.env.example`
5. Remind the user to get testnet NEX from https://faucet.nexus.xyz

### Hardhat Project Setup

```bash
mkdir my-nexus-project && cd my-nexus-project
npm init -y
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox dotenv typescript ts-node @types/node
npx hardhat init  # choose "Create a TypeScript project"
```

Then replace `hardhat.config.ts` with:

```typescript
import { HardhatUserConfig } from 'hardhat/config';
import '@nomicfoundation/hardhat-toolbox';
import * as dotenv from 'dotenv';

dotenv.config();

const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.24',
    settings: {
      optimizer: { enabled: true, runs: 200 },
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
          apiURL: 'https://testnet.explorer.nexus.xyz/api',
          browserURL: 'https://testnet.explorer.nexus.xyz',
        },
      },
    ],
  },
};

export default config;
```

Create `.env.example`:

```
NEXUS_RPC_URL=https://testnet.rpc.nexus.xyz
PRIVATE_KEY=0x_your_private_key_here
NEXUS_EXPLORER_API_KEY=no-key-required
```

### Foundry Project Setup

```bash
forge init my-nexus-project
cd my-nexus-project
```

Replace `foundry.toml` with:

```toml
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
nexus_testnet = { key = "${NEXUS_EXPLORER_API_KEY}", url = "https://testnet.explorer.nexus.xyz/api" }
```

Create `.env.example`:

```
NEXUS_RPC_URL=https://testnet.rpc.nexus.xyz
PRIVATE_KEY=0x_your_private_key_here
NEXUS_EXPLORER_API_KEY=no-key-required
```

---

## Smart Contract Patterns

### ERC-20 Token on Nexus

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title NexusToken — Basic ERC-20 on Nexus
/// @notice Mintable ERC-20 with owner-controlled minting
contract NexusToken is ERC20, Ownable {
    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10 ** 18; // 1 billion tokens

    error MaxSupplyExceeded(uint256 requested, uint256 available);

    constructor(
        string memory name,
        string memory symbol,
        address initialOwner
    ) ERC20(name, symbol) Ownable(initialOwner) {}

    /// @notice Mint tokens to an address (owner only)
    /// @param to Recipient address
    /// @param amount Amount in wei (18 decimals)
    function mint(address to, uint256 amount) external onlyOwner {
        uint256 available = MAX_SUPPLY - totalSupply();
        if (amount > available) revert MaxSupplyExceeded(amount, available);
        _mint(to, amount);
    }
}
```

Install OpenZeppelin:
```bash
# Hardhat
npm install @openzeppelin/contracts

# Foundry
forge install OpenZeppelin/openzeppelin-contracts
```

### Vault Pattern

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title BasicVault — Deposit/withdraw NEX with reentrancy protection
contract BasicVault is ReentrancyGuard, Ownable {
    mapping(address => uint256) private _balances;

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);

    error InsufficientBalance(address user, uint256 requested, uint256 available);
    error ZeroAmount();
    error TransferFailed();

    constructor(address initialOwner) Ownable(initialOwner) {}

    /// @notice Deposit NEX into the vault
    function deposit() external payable {
        if (msg.value == 0) revert ZeroAmount();
        _balances[msg.sender] += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    /// @notice Withdraw NEX from the vault
    /// @param amount Amount in wei to withdraw
    function withdraw(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        uint256 available = _balances[msg.sender];
        if (amount > available) revert InsufficientBalance(msg.sender, amount, available);

        _balances[msg.sender] -= amount;

        (bool success, ) = payable(msg.sender).call{ value: amount }('');
        if (!success) revert TransferFailed();

        emit Withdrawn(msg.sender, amount);
    }

    /// @notice Get a user's vault balance
    function balanceOf(address user) external view returns (uint256) {
        return _balances[user];
    }

    /// @notice Total NEX held in vault
    function totalAssets() external view returns (uint256) {
        return address(this).balance;
    }
}
```

---

## Deployment Guide

### Deploying with Hardhat

1. **Compile**
   ```bash
   npx hardhat compile
   ```

2. **Write a deploy script** (`scripts/deploy.ts`):
   ```typescript
   import { ethers } from 'hardhat';

   async function main(): Promise<void> {
     const [deployer] = await ethers.getSigners();
     console.log('Deployer:', deployer.address);

     const balance = await ethers.provider.getBalance(deployer.address);
     console.log('Balance:', ethers.formatEther(balance), 'NEX');

     const Counter = await ethers.getContractFactory('Counter');
     const counter = await Counter.deploy();
     await counter.waitForDeployment();

     const address = await counter.getAddress();
     console.log('Deployed to:', address);
     console.log('Explorer:', `https://testnet.explorer.nexus.xyz/address/${address}`);
   }

   main().catch((e) => { console.error(e); process.exit(1); });
   ```

3. **Deploy**
   ```bash
   npx hardhat run scripts/deploy.ts --network nexusTestnet
   ```

4. **Verify**
   ```bash
   npx hardhat verify --network nexusTestnet <CONTRACT_ADDRESS>
   ```

### Deploying with Foundry

1. **Build**
   ```bash
   forge build
   ```

2. **Deploy**
   ```bash
   source .env
   forge script script/Deploy.s.sol:DeployCounter \
     --rpc-url https://testnet.rpc.nexus.xyz \
     --broadcast \
     --private-key $PRIVATE_KEY
   ```

3. **Verify**
   ```bash
   forge verify-contract <CONTRACT_ADDRESS> src/Counter.sol:Counter \
     --verifier-url https://testnet.explorer.nexus.xyz/api \
     --chain-id 3945
   ```

---

## Testing

### Hardhat Testing

```bash
# Run all tests
npx hardhat test

# Run with gas reporter
REPORT_GAS=true npx hardhat test

# Fork the testnet for realistic tests
npx hardhat test --network hardhat  # Uses local in-memory network by default
```

Vitest-style test example using Hardhat:

```typescript
import { expect } from 'chai';
import { ethers } from 'hardhat';
import { Counter } from '../typechain-types';

describe('Counter', () => {
  let counter: Counter;

  beforeEach(async () => {
    const Counter = await ethers.getContractFactory('Counter');
    counter = await Counter.deploy() as Counter;
    await counter.waitForDeployment();
  });

  it('starts at zero', async () => {
    expect(await counter.count()).to.equal(0n);
  });

  it('increments', async () => {
    await counter.increment();
    expect(await counter.count()).to.equal(1n);
  });

  it('only owner can reset', async () => {
    const [, nonOwner] = await ethers.getSigners();
    await expect(counter.connect(nonOwner).reset())
      .to.be.revertedWithCustomError(counter, 'Unauthorized');
  });
});
```

### Foundry Testing

```bash
# Run all tests
forge test

# Run with verbose output and gas
forge test -vvv --gas-report

# Run a specific test
forge test --match-test test_Increment -vvv

# Fork testnet for integration tests
forge test --fork-url https://testnet.rpc.nexus.xyz
```

---

## Security Checklist

Before deploying to Nexus mainnet:

- [ ] All unit tests pass: `npx hardhat test` or `forge test`
- [ ] Reentrancy guards (`ReentrancyGuard`) on all external call paths
- [ ] Access control (`Ownable`, `AccessControl`) on all privileged functions
- [ ] Integer overflow protection (automatic in Solidity >=0.8.0)
- [ ] No `tx.origin` for authorization (use `msg.sender`)
- [ ] Custom errors instead of `require` strings (cheaper gas)
- [ ] Events emitted for all state-changing operations
- [ ] `payable` functions have explicit accounting of received ETH/NEX
- [ ] Gas optimization reviewed (loops bounded, storage reads minimized)
- [ ] Slither or Mythril static analysis run
- [ ] [TODO: OFAC compliance requirements if applicable for mainnet]

---

## Common Issues

### "Chain ID mismatch"

Your wallet or config is set to the wrong chain.

**Fix**: Ensure chain ID is `3945` everywhere:
- MetaMask: check Network settings
- Hardhat config: `chainId: 3945`
- Foundry cast: `--chain-id 3945`
- viem: `id: 3945` in chain config

### "Insufficient funds"

You don't have enough testnet NEX for gas.

**Fix**: Get testnet NEX from https://faucet.nexus.xyz

Or use the MCP server: `request_testnet_funds({ address: "0x..." })`

### RPC timeouts

The public testnet RPC may rate-limit.

**Fix**:
- Add retry logic with exponential backoff
- Cache read results where possible
- Consider running a dedicated node [TODO: link to node docs]

### `execution reverted` with no reason

**Fix**: Test the call with `cast call` or `eth_call` first to see revert data:
```bash
cast call 0xCONTRACT "functionName()(returnType)" \
  --rpc-url https://testnet.rpc.nexus.xyz \
  --from 0xYOUR_ADDRESS
```

### Contract not verified on explorer

**Fix**:
1. Wait 1 minute after deployment (explorer indexing delay)
2. Ensure compiler version and optimizer settings match exactly
3. Flatten if using imports: `forge flatten src/Contract.sol > flat.sol`

---

## Quick Reference

| Task | Command |
|---|---|
| Get testnet NEX | Visit https://faucet.nexus.xyz |
| Check balance | `cast balance 0xADDR --rpc-url https://testnet.rpc.nexus.xyz` |
| Deploy (Hardhat) | `npx hardhat run scripts/deploy.ts --network nexusTestnet` |
| Deploy (Foundry) | `forge script script/Deploy.s.sol --rpc-url https://testnet.rpc.nexus.xyz --broadcast` |
| Verify (Hardhat) | `npx hardhat verify --network nexusTestnet 0xCONTRACT` |
| Get block number | `cast block-number --rpc-url https://testnet.rpc.nexus.xyz` |
| Gas price | `cast gas-price --rpc-url https://testnet.rpc.nexus.xyz` |
