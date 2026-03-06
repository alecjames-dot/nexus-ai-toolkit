# SDK & Library Compatibility

All standard Ethereum libraries work with Nexus out of the box. The only required configuration is setting the chain ID to 3945 and the RPC URL.

## ethers.js v6

```bash
npm install ethers
```

```typescript
import { JsonRpcProvider, Wallet, Contract, parseEther, formatEther } from 'ethers';

// Provider
const provider = new JsonRpcProvider('https://testnet.rpc.nexus.xyz', {
  chainId: 3945,
  name: 'nexus-testnet',
});

// Wallet
const wallet = new Wallet(process.env.PRIVATE_KEY!, provider);

// Contract interaction
const contract = new Contract(contractAddress, abi, wallet);
const result = await contract.someReadFunction();
```

## viem

```bash
npm install viem
```

```typescript
import { createPublicClient, createWalletClient, http, parseEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import type { Chain } from 'viem';

export const nexusTestnet: Chain = {
  id: 3945,
  name: 'Nexus Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'NEX',
    symbol: 'NEX',
  },
  rpcUrls: {
    default: {
      http: ['https://testnet.rpc.nexus.xyz'],
      webSocket: ['wss://testnet.rpc.nexus.xyz'],
    },
  },
  blockExplorers: {
    default: {
      name: 'Nexus Explorer',
      url: 'https://testnet.explorer.nexus.xyz',
    },
  },
  testnet: true,
};

// Public client (read-only)
export const publicClient = createPublicClient({
  chain: nexusTestnet,
  transport: http(),
});

// Wallet client (signing)
const account = privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`);
export const walletClient = createWalletClient({
  account,
  chain: nexusTestnet,
  transport: http(),
});
```

## wagmi v2

```bash
npm install wagmi viem @tanstack/react-query
```

```typescript
import { createConfig, http } from 'wagmi';
import type { Chain } from 'wagmi/chains';

export const nexusTestnet = {
  id: 3945,
  name: 'Nexus Testnet',
  nativeCurrency: { name: 'NEX', symbol: 'NEX', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://testnet.rpc.nexus.xyz'] },
  },
  blockExplorers: {
    default: { name: 'Nexus Explorer', url: 'https://testnet.explorer.nexus.xyz' },
  },
  testnet: true,
} as const satisfies Chain;

export const wagmiConfig = createConfig({
  chains: [nexusTestnet],
  transports: {
    [nexusTestnet.id]: http(),
  },
});
```

## Hardhat (ethers plugin)

```bash
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox
```

Network config in `hardhat.config.ts`:

```typescript
networks: {
  nexusTestnet: {
    url: 'https://testnet.rpc.nexus.xyz',
    chainId: 3945,
    accounts: [process.env.PRIVATE_KEY!],
  },
},
```

## Foundry (cast)

```bash
# Check balance
cast balance 0xYOUR_ADDRESS --rpc-url https://testnet.rpc.nexus.xyz

# Send transaction
cast send 0xRECIPIENT --value 0.1ether --rpc-url https://testnet.rpc.nexus.xyz --private-key $PRIVATE_KEY

# Call contract
cast call 0xCONTRACT "count()(uint256)" --rpc-url https://testnet.rpc.nexus.xyz
```
