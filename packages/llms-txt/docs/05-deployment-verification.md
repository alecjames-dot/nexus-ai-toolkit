# Deployment & Verification

## Deploying with Hardhat

### 1. Install dependencies

```bash
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox dotenv
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and set PRIVATE_KEY=0x...
```

### 3. Write deploy script

```typescript
// scripts/deploy.ts
import { ethers } from 'hardhat';

async function main(): Promise<void> {
  const [deployer] = await ethers.getSigners();
  console.log('Deploying from:', deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log('Balance:', ethers.formatEther(balance), 'NEX');

  const Counter = await ethers.getContractFactory('Counter');
  const counter = await Counter.deploy();
  await counter.waitForDeployment();

  const address = await counter.getAddress();
  console.log('Counter deployed to:', address);
  console.log('Explorer:', `https://nexus.testnet.blockscout.com/address/${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
```

### 4. Deploy

```bash
npx hardhat run scripts/deploy.ts --network nexusTestnet
```

### 5. Verify on Blockscout

```bash
npx hardhat verify --network nexusTestnet 0xCONTRACT_ADDRESS
# With constructor args:
npx hardhat verify --network nexusTestnet 0xCONTRACT_ADDRESS "arg1" "arg2"
```

The `hardhat.config.ts` must point `apiURL` to the Blockscout API:
```typescript
apiURL: 'https://nexus.testnet.blockscout.com/api',
browserURL: 'https://nexus.testnet.blockscout.com',
```

## Deploying with Foundry

### 1. Install Foundry

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

### 2. Configure foundry.toml

```toml
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
evm_version = "london"
optimizer = true
optimizer_runs = 200

[rpc_endpoints]
nexus_testnet = "${NEXUS_RPC_URL}"
```

### 3. Write deploy script

```solidity
// script/Deploy.s.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { Script, console } from "forge-std/Script.sol";
import { Counter } from "../src/Counter.sol";

contract DeployCounter is Script {
    function run() external returns (Counter counter) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerPrivateKey);
        counter = new Counter();
        vm.stopBroadcast();

        console.log("Counter deployed to:", address(counter));
        console.log("Explorer: https://nexus.testnet.blockscout.com/address/", address(counter));
    }
}
```

### 4. Deploy

```bash
source .env
forge script script/Deploy.s.sol:DeployCounter \
  --rpc-url https://testnet.rpc.nexus.xyz \
  --broadcast \
  --private-key $PRIVATE_KEY
```

### 5. Verify with Foundry (Blockscout)

```bash
forge verify-contract \
  0xCONTRACT_ADDRESS \
  src/Counter.sol:Counter \
  --verifier blockscout \
  --verifier-url https://nexus.testnet.blockscout.com/api \
  --chain-id 3945
```

## Getting Testnet NEX

Before deploying, you need testnet NEX for gas:

**Option 1 — Nexus Faucet:**
1. Visit https://faucet.nexus.xyz
2. Enter your wallet address
3. Receive testnet NEX

**Option 2 — Alchemy Faucet:**
1. Visit https://faucets.alchemy.com/faucets/nexus-testnet
2. Sign in and request funds

**Option 3 — MCP tool:**
```
request_testnet_funds({ address: "0x..." })
```

## Useful Explorer Links

| Resource | URL |
|---|---|
| Blockscout Explorer | https://nexus.testnet.blockscout.com |
| Testnet III Explorer | https://testnet3.explorer.nexus.xyz |
| Nexus Explorer | https://testnet.explorer.nexus.xyz |
