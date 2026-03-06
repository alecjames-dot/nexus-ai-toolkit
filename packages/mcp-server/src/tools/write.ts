/**
 * write.ts — Transaction-sending operations (require private key)
 *
 * All write operations include a dry-run step by default.
 * Pass dryRun: false to execute the actual transaction.
 */

import {
  isAddress,
  parseEther,
  parseAbi,
  type PublicClient,
  type WalletClient,
  type Transport,
  type Chain,
  type Account,
} from 'viem';
import { classifyRpcError, makeError, type StructuredError } from '../utils/errors.js';
import type { NexusConfig } from '../config.js';
import { buildWalletClient } from '../utils/provider.js';

type ToolResult = string;

function ok(data: unknown): ToolResult {
  return JSON.stringify(data, (_, value) =>
    typeof value === 'bigint' ? value.toString() : value
  , 2);
}

function errResult(structured: StructuredError): ToolResult {
  return JSON.stringify(structured, null, 2);
}

function requirePrivateKey(config: NexusConfig): WalletClient<Transport, Chain, Account> | ToolResult {
  if (!config.privateKey) {
    return errResult(makeError(
      'MISSING_PRIVATE_KEY',
      'NEXUS_PRIVATE_KEY environment variable is not set',
      'Set NEXUS_PRIVATE_KEY=0x<your-private-key> in your environment or .env file'
    ));
  }
  try {
    return buildWalletClient(config);
  } catch (error) {
    return errResult(makeError(
      'INVALID_PRIVATE_KEY',
      error instanceof Error ? error.message : String(error),
      'Ensure NEXUS_PRIVATE_KEY is a valid 32-byte hex private key'
    ));
  }
}

// ---------------------------------------------------------------------------
// send_transaction
// ---------------------------------------------------------------------------

export async function sendTransaction(
  publicClient: PublicClient,
  config: NexusConfig,
  to: string,
  valueEth: string,
  dryRun = true
): Promise<ToolResult> {
  if (!isAddress(to)) {
    return errResult(makeError('INVALID_ADDRESS', `"${to}" is not a valid address`, 'Provide a 0x-prefixed 42-character hex address'));
  }

  let valueWei: bigint;
  try {
    valueWei = parseEther(valueEth);
  } catch {
    return errResult(makeError('RPC_ERROR', `Cannot parse value "${valueEth}" as ETH amount`, 'Provide value as a decimal string, e.g. "0.1" for 0.1 NEX'));
  }

  // Estimate gas first regardless of dry-run mode
  let gasEstimate: bigint;
  try {
    gasEstimate = await publicClient.estimateGas({ to: to as `0x${string}`, value: valueWei });
  } catch (error) {
    return errResult(classifyRpcError(error));
  }

  const gasPrice = await publicClient.getGasPrice();
  const estimatedFeeWei = gasEstimate * gasPrice;

  if (dryRun) {
    return ok({
      dryRun: true,
      to,
      valueNEX: valueEth,
      valueWei: valueWei.toString(),
      estimatedGas: gasEstimate.toString(),
      estimatedFeeWei: estimatedFeeWei.toString(),
      estimatedFeeNEX: (Number(estimatedFeeWei) / 1e18).toFixed(8),
      message: 'Dry run complete. Pass dryRun: false to execute this transaction.',
    });
  }

  const walletClientOrError = requirePrivateKey(config);
  if (typeof walletClientOrError === 'string') return walletClientOrError;

  try {
    const hash = await walletClientOrError.sendTransaction({
      to: to as `0x${string}`,
      value: valueWei,
    });
    return ok({
      txHash: hash,
      explorer: `${config.explorerUrl}/tx/${hash}`,
      message: 'Transaction sent. Use get_transaction_receipt to check status.',
    });
  } catch (error) {
    return errResult(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// deploy_contract
// ---------------------------------------------------------------------------

export async function deployContract(
  publicClient: PublicClient,
  config: NexusConfig,
  abiJson: string,
  bytecode: string,
  constructorArgs: unknown[] = [],
  dryRun = true
): Promise<ToolResult> {
  let abi: ReturnType<typeof parseAbi>;
  try {
    const parsed: unknown = JSON.parse(abiJson);
    abi = parsed as ReturnType<typeof parseAbi>;
  } catch {
    return errResult(makeError('INVALID_ABI', 'Could not parse ABI JSON', 'Provide a valid JSON ABI array'));
  }

  const cleanBytecode = bytecode.startsWith('0x') ? bytecode : `0x${bytecode}`;

  if (dryRun) {
    return ok({
      dryRun: true,
      message: 'Dry run: ABI parsed successfully. Pass dryRun: false to deploy.',
      abiEntries: (abi as unknown[]).length,
      bytecodeLength: cleanBytecode.length,
    });
  }

  const walletClientOrError = requirePrivateKey(config);
  if (typeof walletClientOrError === 'string') return walletClientOrError;

  try {
    const hash = await walletClientOrError.deployContract({
      abi,
      bytecode: cleanBytecode as `0x${string}`,
      args: constructorArgs,
    });

    // Wait for receipt to get contract address
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    return ok({
      txHash: hash,
      contractAddress: receipt.contractAddress,
      explorer: receipt.contractAddress
        ? `${config.explorerUrl}/address/${receipt.contractAddress}`
        : undefined,
      status: receipt.status,
      gasUsed: receipt.gasUsed.toString(),
    });
  } catch (error) {
    return errResult(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// write_contract
// ---------------------------------------------------------------------------

export async function writeContract(
  publicClient: PublicClient,
  config: NexusConfig,
  contractAddress: string,
  abiJson: string,
  functionName: string,
  args: unknown[] = [],
  valueEth?: string,
  dryRun = true
): Promise<ToolResult> {
  if (!isAddress(contractAddress)) {
    return errResult(makeError('INVALID_ADDRESS', `contractAddress "${contractAddress}" is not valid`, 'Provide a 0x-prefixed 42-character hex address'));
  }

  let abi: ReturnType<typeof parseAbi>;
  try {
    const parsed: unknown = JSON.parse(abiJson);
    if (Array.isArray(parsed) && typeof (parsed as unknown[])[0] === 'string') {
      abi = parseAbi(parsed as readonly string[]);
    } else {
      abi = parsed as ReturnType<typeof parseAbi>;
    }
  } catch {
    return errResult(makeError('INVALID_ABI', 'Could not parse ABI JSON', 'Provide a valid JSON ABI or human-readable ABI array'));
  }

  const value = valueEth ? parseEther(valueEth) : undefined;

  // Simulate first
  try {
    await publicClient.simulateContract({
      address: contractAddress as `0x${string}`,
      abi,
      functionName,
      args,
      value,
    });
  } catch (error) {
    return errResult(classifyRpcError(error));
  }

  if (dryRun) {
    return ok({
      dryRun: true,
      contractAddress,
      functionName,
      args,
      valueNEX: valueEth,
      message: 'Simulation successful. Pass dryRun: false to send the transaction.',
    });
  }

  const walletClientOrError = requirePrivateKey(config);
  if (typeof walletClientOrError === 'string') return walletClientOrError;

  try {
    const hash = await walletClientOrError.writeContract({
      address: contractAddress as `0x${string}`,
      abi,
      functionName,
      args,
      value,
    });
    return ok({
      txHash: hash,
      explorer: `${config.explorerUrl}/tx/${hash}`,
      message: 'Transaction sent. Use get_transaction_receipt to check status.',
    });
  } catch (error) {
    return errResult(classifyRpcError(error));
  }
}
