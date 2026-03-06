# @nexus/claude-skill

A Claude Code skill package that teaches Claude how to develop, test, and deploy smart contracts on the Nexus EVM blockchain. Contains `skill.md` (the main instruction file Claude reads) and ready-to-use project templates.

## What it does

Provides Claude Code with:

- Complete chain configuration for Nexus Testnet (chain ID 3945, RPC, explorer, faucet)
- Step-by-step setup guides for Hardhat and Foundry projects
- Production-ready smart contract patterns (ERC-20, Vault)
- Deployment and verification walkthroughs
- A security checklist for mainnet deployments
- Common error solutions

## Quickstart

### Using the skill in Claude Code

Reference `skill.md` in your Claude Code session or add it to your project's Claude instructions. Claude will then know how to:

- Scaffold a new Nexus project (`nexus init`)
- Configure Hardhat/Foundry for Nexus Testnet
- Deploy and verify contracts
- Troubleshoot common issues

### Using the templates

**Hardhat starter**:
```bash
cp -r templates/hardhat-starter my-nexus-project
cd my-nexus-project
npm install
cp .env.example .env
# Edit .env with your private key
npx hardhat test        # Run tests
npx hardhat run scripts/deploy.ts --network nexusTestnet  # Deploy
```

**Foundry starter**:
```bash
cp -r templates/foundry-starter my-nexus-project
cd my-nexus-project
forge install           # Install forge-std
cp .env.example .env
# Edit .env with your private key
forge test              # Run tests
source .env && forge script script/Deploy.s.sol --rpc-url https://testnet.rpc.nexus.xyz --broadcast
```

**Contract templates**:

Copy `templates/contracts/BasicToken.sol` or `templates/contracts/Vault.sol` into your project. Both compile with OpenZeppelin v5.x and include full NatSpec documentation.

## Running skill tests

```bash
npm test
```

Tests verify:
- `skill.md` contains all required sections
- All template files exist
- Solidity files use correct pragma versions
- Security patterns are correctly implemented (checks-effects-interactions, reentrancy guards)

## Architecture

```
packages/claude-skill/
├── skill.md                    — Main skill file (Claude reads this)
├── templates/
│   ├── hardhat-starter/        — Complete Hardhat project, ready to deploy
│   │   ├── hardhat.config.ts   — Nexus Testnet pre-configured
│   │   ├── contracts/Counter.sol
│   │   ├── scripts/deploy.ts
│   │   └── test/Counter.test.ts
│   ├── foundry-starter/        — Complete Foundry project, ready to deploy
│   │   ├── foundry.toml        — Nexus Testnet pre-configured
│   │   ├── src/Counter.sol
│   │   ├── script/Deploy.s.sol
│   │   └── test/Counter.t.sol
│   └── contracts/
│       ├── BasicToken.sol      — ERC-20 with permit and burnable
│       └── Vault.sol           — Native token vault with pause and emergency withdraw
└── tests/
    └── skill-structure.test.ts — Structural tests
```
