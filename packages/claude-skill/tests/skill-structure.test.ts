/**
 * Tests that the skill package structure is complete and correct.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const SKILL_DIR = path.resolve(__dirname, '..');

function exists(relativePath: string): boolean {
  return fs.existsSync(path.join(SKILL_DIR, relativePath));
}

function read(relativePath: string): string {
  return fs.readFileSync(path.join(SKILL_DIR, relativePath), 'utf-8');
}

describe('skill.md structure', () => {
  it('skill.md exists', () => {
    expect(exists('skill.md')).toBe(true);
  });

  it('contains chain configuration section', () => {
    const content = read('skill.md');
    expect(content).toContain('## Chain Configuration');
    expect(content).toContain('3945');
    expect(content).toContain('https://testnet.rpc.nexus.xyz');
    expect(content).toContain('NEX');
  });

  it('contains project setup section', () => {
    const content = read('skill.md');
    expect(content).toContain('## Project Setup');
    expect(content).toContain('Hardhat');
    expect(content).toContain('Foundry');
  });

  it('contains smart contract patterns', () => {
    const content = read('skill.md');
    expect(content).toContain('## Smart Contract Patterns');
    expect(content).toContain('ERC-20');
    expect(content).toContain('Vault');
  });

  it('contains deployment guide', () => {
    const content = read('skill.md');
    expect(content).toContain('## Deployment Guide');
    expect(content).toContain('nexusTestnet');
  });

  it('contains security checklist', () => {
    const content = read('skill.md');
    expect(content).toContain('## Security Checklist');
    expect(content).toContain('Reentrancy');
  });

  it('contains common issues section', () => {
    const content = read('skill.md');
    expect(content).toContain('## Common Issues');
    expect(content).toContain('Chain ID mismatch');
    expect(content).toContain('Insufficient funds');
  });

  it('mentions the faucet URL', () => {
    const content = read('skill.md');
    expect(content).toContain('https://faucet.nexus.xyz');
  });
});

describe('template files exist', () => {
  const expectedFiles = [
    'templates/hardhat-starter/hardhat.config.ts',
    'templates/hardhat-starter/contracts/Counter.sol',
    'templates/hardhat-starter/scripts/deploy.ts',
    'templates/hardhat-starter/test/Counter.test.ts',
    'templates/hardhat-starter/package.json',
    'templates/hardhat-starter/.env.example',
    'templates/foundry-starter/foundry.toml',
    'templates/foundry-starter/src/Counter.sol',
    'templates/foundry-starter/script/Deploy.s.sol',
    'templates/foundry-starter/test/Counter.t.sol',
    'templates/foundry-starter/.env.example',
    'templates/contracts/BasicToken.sol',
    'templates/contracts/Vault.sol',
  ];

  for (const filePath of expectedFiles) {
    it(`${filePath} exists`, () => {
      expect(exists(filePath)).toBe(true);
    });
  }
});

describe('Solidity template correctness', () => {
  it('Counter.sol uses ^0.8.24', () => {
    const hardhat = read('templates/hardhat-starter/contracts/Counter.sol');
    const foundry = read('templates/foundry-starter/src/Counter.sol');
    expect(hardhat).toContain('pragma solidity ^0.8.24');
    expect(foundry).toContain('pragma solidity ^0.8.24');
  });

  it('BasicToken.sol imports OpenZeppelin ERC20', () => {
    const content = read('templates/contracts/BasicToken.sol');
    expect(content).toContain('@openzeppelin/contracts/token/ERC20/ERC20.sol');
  });

  it('Vault.sol uses ReentrancyGuard', () => {
    const content = read('templates/contracts/Vault.sol');
    expect(content).toContain('ReentrancyGuard');
    expect(content).toContain('nonReentrant');
  });

  it('Vault.sol uses checks-effects-interactions pattern', () => {
    const content = read('templates/contracts/Vault.sol');
    // State changes happen before external call
    const withdrawIndex = content.indexOf('function withdraw');
    const balanceUpdateIndex = content.indexOf('_balances[msg.sender] -= amount', withdrawIndex);
    const externalCallIndex = content.indexOf('payable(msg.sender).call', withdrawIndex);
    expect(balanceUpdateIndex).toBeLessThan(externalCallIndex);
  });

  it('hardhat.config.ts targets nexusTestnet with chainId 3945', () => {
    const content = read('templates/hardhat-starter/hardhat.config.ts');
    expect(content).toContain('nexusTestnet');
    expect(content).toContain('3945');
    expect(content).toContain('https://testnet.rpc.nexus.xyz');
  });

  it('foundry.toml has nexus_testnet rpc endpoint', () => {
    const content = read('templates/foundry-starter/foundry.toml');
    expect(content).toContain('nexus_testnet');
    expect(content).toContain('NEXUS_RPC_URL');
  });

  it('.env.example files reference PRIVATE_KEY', () => {
    const hardhat = read('templates/hardhat-starter/.env.example');
    const foundry = read('templates/foundry-starter/.env.example');
    expect(hardhat).toContain('PRIVATE_KEY');
    expect(foundry).toContain('PRIVATE_KEY');
  });
});
