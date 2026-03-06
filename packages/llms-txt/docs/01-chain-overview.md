# Nexus Chain Overview

## What is Nexus?

Nexus is a Layer 1 blockchain that unifies high-performance execution, deterministic consensus, and verifiable computation into a single protocol. It is purpose-built for verifiable, high-performance computation and financial applications.

## Architecture

Nexus uses a three-layer architecture:

- **Execution Layer** — Two parallel state machines running concurrently:
  - **NexusEVM**: Full Ethereum-compatible environment for smart contracts. Same bytecode, same gas semantics, standard developer tooling.
  - **NexusCore**: High-performance runtime hosting enshrined co-processors for specialized financial operations (50–100 ms block times).
- **Consensus Layer** — **NexusBFT**, a custom Byzantine Fault Tolerant protocol that finalizes blocks, validates execution commitments, and governs co-processor lifecycle.
- **Verification Layer** — The **Nexus zkVM**, a Rust-based zero-knowledge virtual machine that generates cryptographic proofs of correct execution. Note: the zkVM proves Rust programs — it is separate from NexusEVM.

## Consensus Mechanism

**NexusBFT** — a custom BFT consensus protocol. Each block contains a Merkle commitment to execution state, validator signatures, and optional co-processor registry updates. Protocol-level extensibility is achieved without hard forks.

## Block Time and Finality

- **NexusCore blocks**: 50–100 ms intervals (real-time trading and risk operations)
- **NexusEVM blocks**: Every 4–10 Core blocks — sub-second confirmation
- Cross-domain atomicity: if either NexusEVM or NexusCore side fails, the transaction reverts globally

## EVM Compatibility

NexusEVM is fully EVM-compatible at the bytecode level:

- **Same contract bytecode and gas semantics** as Ethereum — no modifications required
- **Solidity**: All versions; ^0.8.x recommended for modern features
- **Vyper**: Supported
- **Opcodes**: Full standard EVM opcode set
- **Precompiles**: All standard Ethereum precompiles supported; additional NexusCore precompiles available for cross-domain calls
- **Developer tooling**: Hardhat, Foundry, ethers.js, viem, wagmi — all work without modification

## Network Parameters (Testnet)

| Parameter | Value |
|---|---|
| Chain ID | 3945 |
| Native Token | NEX |
| RPC (HTTP) | https://testnet.rpc.nexus.xyz |
| RPC (WebSocket) | wss://testnet.rpc.nexus.xyz |
| Explorer (Blockscout) | https://nexus.testnet.blockscout.com |
| Explorer (alt) | https://testnet.explorer.nexus.xyz |
| Faucet | https://faucet.nexus.xyz |
| Faucet (Alchemy) | https://faucets.alchemy.com/faucets/nexus-testnet |

## The Nexus zkVM (separate from NexusEVM)

The Nexus zkVM is a modular, prover-optimized virtual machine written in Rust. It proves the correct execution of Rust programs and generates succinct verifiable proofs. It is currently experimental and not recommended for production use.

- Implements the RISC-V instruction set
- Generates zero-knowledge proofs of arbitrary computation
- Powers the Verification Layer — progressively compresses chain execution into a Universal Proof
- SDK available for writing provable Rust programs: https://docs.nexus.xyz/zkvm/development/getting-started

**Key distinction**: NexusEVM runs Solidity and is what developers use for smart contracts. The Nexus zkVM runs Rust and is what the network uses to prove execution correctness.
