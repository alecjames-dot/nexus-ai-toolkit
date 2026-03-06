/**
 * dev.ts — Developer utility tools
 *
 * compile_solidity: Compile Solidity source using solc-js (WASM)
 * estimate_gas: Estimate gas for a transaction
 * request_testnet_funds: Request NEX from the testnet faucet
 */

import { isAddress, type PublicClient } from 'viem';
import { classifyRpcError, makeError, type StructuredError } from '../utils/errors.js';
import type { NexusConfig } from '../config.js';

type ToolResult = string;

function ok(data: unknown): ToolResult {
  return JSON.stringify(data, (_, value) =>
    typeof value === 'bigint' ? value.toString() : value
  , 2);
}

function errResult(structured: StructuredError): ToolResult {
  return JSON.stringify(structured, null, 2);
}

// ---------------------------------------------------------------------------
// compile_solidity
// ---------------------------------------------------------------------------

interface SolcInput {
  language: string;
  sources: Record<string, { content: string }>;
  settings: {
    outputSelection: Record<string, Record<string, string[]>>;
    optimizer?: { enabled: boolean; runs: number };
    evmVersion?: string;
  };
}

interface SolcOutput {
  errors?: Array<{ severity: string; formattedMessage: string; message: string }>;
  contracts?: Record<string, Record<string, {
    abi: unknown[];
    evm: {
      bytecode: { object: string; opcodes: string };
      deployedBytecode: { object: string };
    };
  }>>;
}

export async function compileSolidity(
  source: string,
  contractName: string
): Promise<ToolResult> {
  // Dynamically require solc to avoid loading the heavy WASM module unless needed
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const solc = require('solc') as {
    compile: (input: string) => string;
    version: () => string;
  };

  const input: SolcInput = {
    language: 'Solidity',
    sources: {
      'contract.sol': { content: source },
    },
    settings: {
      outputSelection: {
        '*': { '*': ['abi', 'evm.bytecode', 'evm.deployedBytecode'] },
      },
      optimizer: { enabled: true, runs: 200 },
      evmVersion: 'london',
    },
  };

  let output: SolcOutput;
  try {
    output = JSON.parse(solc.compile(JSON.stringify(input))) as SolcOutput;
  } catch (error) {
    return errResult(makeError(
      'COMPILATION_FAILED',
      `solc compilation threw: ${error instanceof Error ? error.message : String(error)}`,
      'Check that solc is installed: npm install solc'
    ));
  }

  const errors = (output.errors ?? []).filter((e) => e.severity === 'error');
  const warnings = (output.errors ?? []).filter((e) => e.severity === 'warning');

  if (errors.length > 0) {
    return errResult(makeError(
      'COMPILATION_FAILED',
      `Solidity compilation failed with ${errors.length} error(s):\n${errors.map((e) => e.formattedMessage).join('\n')}`,
      'Fix the reported errors in your Solidity source and retry'
    ));
  }

  const contracts = output.contracts?.['contract.sol'];
  if (!contracts) {
    return errResult(makeError(
      'COMPILATION_FAILED',
      'No contracts found in compiler output',
      `Ensure your source file contains a contract named "${contractName}" or check for syntax errors`
    ));
  }

  const contract = contracts[contractName];
  if (!contract) {
    const available = Object.keys(contracts).join(', ');
    return errResult(makeError(
      'COMPILATION_FAILED',
      `Contract "${contractName}" not found. Available: ${available}`,
      `Use one of the available contract names: ${available}`
    ));
  }

  return ok({
    contractName,
    solcVersion: solc.version(),
    abi: contract.abi,
    bytecode: `0x${contract.evm.bytecode.object}`,
    deployedBytecode: `0x${contract.evm.deployedBytecode.object}`,
    warnings: warnings.map((w) => w.message),
    message: warnings.length > 0
      ? `Compiled successfully with ${warnings.length} warning(s). ABI and bytecode ready for deploy_contract.`
      : 'Compiled successfully. ABI and bytecode ready for deploy_contract.',
  });
}

// ---------------------------------------------------------------------------
// estimate_gas
// ---------------------------------------------------------------------------

export async function estimateGas(
  publicClient: PublicClient,
  config: NexusConfig,
  to: string,
  data?: string,
  valueEth?: string
): Promise<ToolResult> {
  if (!isAddress(to)) {
    return errResult(makeError('INVALID_ADDRESS', `"${to}" is not a valid address`, 'Provide a 0x-prefixed 42-character hex address'));
  }

  let value: bigint | undefined;
  if (valueEth) {
    try {
      const { parseEther } = await import('viem');
      value = parseEther(valueEth);
    } catch {
      return errResult(makeError('RPC_ERROR', `Cannot parse value "${valueEth}"`, 'Provide value as a decimal string, e.g. "0.1" for 0.1 NEX'));
    }
  }

  try {
    const gasEstimate = await publicClient.estimateGas({
      to: to as `0x${string}`,
      data: data ? (data as `0x${string}`) : undefined,
      value,
    });

    const gasPrice = await publicClient.getGasPrice();
    const estimatedFeeWei = gasEstimate * gasPrice;

    return ok({
      gasEstimate: gasEstimate.toString(),
      gasPriceWei: gasPrice.toString(),
      gasPriceGwei: (Number(gasPrice) / 1e9).toFixed(4),
      estimatedFeeWei: estimatedFeeWei.toString(),
      estimatedFeeNEX: (Number(estimatedFeeWei) / 1e18).toFixed(8),
      chainId: config.chainId,
    });
  } catch (error) {
    return errResult(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// request_testnet_funds
// ---------------------------------------------------------------------------

const FAUCET_BASE_URL = 'https://faucet.nexus.xyz';

export async function requestTestnetFunds(address: string): Promise<ToolResult> {
  if (!isAddress(address)) {
    return errResult(makeError(
      'INVALID_ADDRESS',
      `"${address}" is not a valid Ethereum address`,
      'Provide a 0x-prefixed 42-character hex address'
    ));
  }

  // The Nexus faucet API endpoint is not publicly documented.
  // [TODO: verify exact API endpoint with Nexus team]
  // Attempting the most common faucet API pattern:
  const endpoint = `${FAUCET_BASE_URL}/api/claim`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address }),
    });

    const responseText = await response.text();

    if (!response.ok) {
      // Many faucets return useful error messages in the body
      let detail = responseText;
      try {
        const parsed = JSON.parse(responseText) as Record<string, unknown>;
        detail = String(parsed['message'] ?? parsed['error'] ?? responseText);
      } catch {
        // Use raw text
      }

      return errResult(makeError(
        'FAUCET_ERROR',
        `Faucet request failed (HTTP ${response.status}): ${detail}`,
        `[TODO: verify faucet API endpoint] Try visiting ${FAUCET_BASE_URL} directly to request funds manually`
      ));
    }

    let data: unknown;
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { message: responseText };
    }

    return ok({
      address,
      faucetUrl: FAUCET_BASE_URL,
      response: data,
      message: 'Faucet request submitted. Funds should arrive within 1–2 minutes.',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return errResult(makeError(
      'FAUCET_ERROR',
      `Could not reach faucet: ${message}`,
      `Visit ${FAUCET_BASE_URL} manually to request testnet NEX, or check your network connection`
    ));
  }
}
