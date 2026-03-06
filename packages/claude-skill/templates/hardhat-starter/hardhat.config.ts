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
      url: process.env['NEXUS_RPC_URL'] ?? 'https://testnet.rpc.nexus.xyz',
      chainId: 3945,
      accounts: process.env['PRIVATE_KEY'] ? [process.env['PRIVATE_KEY']] : [],
    },
  },
  etherscan: {
    apiKey: {
      nexusTestnet: process.env['NEXUS_EXPLORER_API_KEY'] ?? 'no-key-required',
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
  typechain: {
    outDir: 'typechain-types',
    target: 'ethers-v6',
  },
};

export default config;
