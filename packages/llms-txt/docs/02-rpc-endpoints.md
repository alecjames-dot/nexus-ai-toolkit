# RPC Endpoints

## Testnet Endpoints

| Transport | URL |
|---|---|
| HTTP | https://testnet.rpc.nexus.xyz |
| WebSocket | wss://testnet.rpc.nexus.xyz |

## Block Explorers

| Explorer | URL | Notes |
|---|---|---|
| Blockscout (primary) | https://nexus.testnet.blockscout.com | Blockscout-compatible API |
| Nexus Explorer | https://testnet.explorer.nexus.xyz | Alternative |
| Testnet III Explorer | https://testnet3.explorer.nexus.xyz | Testnet III specific |

## Faucets

| Faucet | URL |
|---|---|
| Nexus Faucet | https://faucet.nexus.xyz |
| Alchemy Faucet | https://faucets.alchemy.com/faucets/nexus-testnet |

## Authentication

The public testnet RPC requires no authentication. Rate limits apply — add retry logic with exponential backoff for production use.

## curl Examples

### Get block number

```bash
curl -X POST https://testnet.rpc.nexus.xyz \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

### Get balance

```bash
curl -X POST https://testnet.rpc.nexus.xyz \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0xYOUR_ADDRESS","latest"],"id":1}'
```

### Get gas price

```bash
curl -X POST https://testnet.rpc.nexus.xyz \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_gasPrice","params":[],"id":1}'
```

## ethers.js v6 Examples

### Setup provider

```typescript
import { JsonRpcProvider } from 'ethers';

const provider = new JsonRpcProvider('https://testnet.rpc.nexus.xyz', {
  chainId: 3945,
  name: 'nexus-testnet',
});
```

### Get block number

```typescript
const blockNumber = await provider.getBlockNumber();
console.log('Current block:', blockNumber);
```

### Get balance

```typescript
const balance = await provider.getBalance('0xYOUR_ADDRESS');
console.log('Balance (wei):', balance.toString());
console.log('Balance (NEX):', ethers.formatEther(balance));
```

### Send transaction

```typescript
import { Wallet, parseEther } from 'ethers';

const wallet = new Wallet(process.env.PRIVATE_KEY!, provider);

const tx = await wallet.sendTransaction({
  to: '0xRECIPIENT_ADDRESS',
  value: parseEther('0.1'),
});
const receipt = await tx.wait();
console.log('Tx hash:', receipt?.hash);
```

## viem Examples

### Setup client

```typescript
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import type { Chain } from 'viem';

export const nexusTestnet: Chain = {
  id: 3945,
  name: 'Nexus Testnet',
  nativeCurrency: { name: 'NEX', symbol: 'NEX', decimals: 18 },
  rpcUrls: {
    default: {
      http: ['https://testnet.rpc.nexus.xyz'],
      webSocket: ['wss://testnet.rpc.nexus.xyz'],
    },
  },
  blockExplorers: {
    default: {
      name: 'Nexus Explorer (Blockscout)',
      url: 'https://nexus.testnet.blockscout.com',
    },
  },
  testnet: true,
};

export const publicClient = createPublicClient({
  chain: nexusTestnet,
  transport: http(),
});
```

### Get block number

```typescript
const blockNumber = await publicClient.getBlockNumber();
```

### Get balance

```typescript
const balance = await publicClient.getBalance({
  address: '0xYOUR_ADDRESS',
});
```

### Send transaction

```typescript
const account = privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`);

const walletClient = createWalletClient({
  account,
  chain: nexusTestnet,
  transport: http(),
});

const hash = await walletClient.sendTransaction({
  to: '0xRECIPIENT',
  value: parseEther('0.1'),
});
```

## WebSocket Usage

```typescript
import { WebSocketProvider } from 'ethers';

const wsProvider = new WebSocketProvider('wss://testnet.rpc.nexus.xyz');

wsProvider.on('block', (blockNumber) => {
  console.log('New block:', blockNumber);
});
```
