/**
 * read.ts — Read-only blockchain query tools (no private key required)
 */

import { isAddress, isHash, parseAbi, type PublicClient } from 'viem';
import { classifyRpcError, makeError, type StructuredError } from '../utils/errors.js';
import type { NexusConfig } from '../config.js';

type ToolResult = string;

function ok(data: unknown): ToolResult {
  return JSON.stringify(data, (_, value) =>
    typeof value === 'bigint' ? value.toString() : value
  , 2);
}

function err(structured: StructuredError): ToolResult {
  return JSON.stringify(structured, null, 2);
}

// ---------------------------------------------------------------------------
// get_balance
// ---------------------------------------------------------------------------

export async function getBalance(
  client: PublicClient,
  address: string
): Promise<ToolResult> {
  if (!isAddress(address)) {
    return err(makeError('INVALID_ADDRESS', `"${address}" is not a valid Ethereum address`, 'Provide a 0x-prefixed 42-character hex address'));
  }

  try {
    const balanceWei = await client.getBalance({ address: address as `0x${string}` });
    const balanceEther = Number(balanceWei) / 1e18;
    return ok({
      address,
      balanceWei: balanceWei.toString(),
      balanceNEX: balanceEther.toFixed(6),
    });
  } catch (error) {
    return err(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// get_token_balance
// ---------------------------------------------------------------------------

const ERC20_BALANCE_ABI = parseAbi(['function balanceOf(address) view returns (uint256)', 'function decimals() view returns (uint8)', 'function symbol() view returns (string)']);

export async function getTokenBalance(
  client: PublicClient,
  address: string,
  tokenAddress: string
): Promise<ToolResult> {
  if (!isAddress(address)) {
    return err(makeError('INVALID_ADDRESS', `address "${address}" is not valid`, 'Provide a 0x-prefixed 42-character hex address'));
  }
  if (!isAddress(tokenAddress)) {
    return err(makeError('INVALID_ADDRESS', `tokenAddress "${tokenAddress}" is not valid`, 'Provide the ERC-20 contract address as a 0x-prefixed hex string'));
  }

  try {
    const [balance, decimals, symbol] = await Promise.all([
      client.readContract({ address: tokenAddress as `0x${string}`, abi: ERC20_BALANCE_ABI, functionName: 'balanceOf', args: [address as `0x${string}`] }),
      client.readContract({ address: tokenAddress as `0x${string}`, abi: ERC20_BALANCE_ABI, functionName: 'decimals' }),
      client.readContract({ address: tokenAddress as `0x${string}`, abi: ERC20_BALANCE_ABI, functionName: 'symbol' }),
    ]);
    const divisor = BigInt(10) ** BigInt(decimals);
    const whole = balance / divisor;
    const fraction = balance % divisor;
    return ok({
      address,
      tokenAddress,
      symbol,
      balance: balance.toString(),
      formatted: `${whole}.${fraction.toString().padStart(decimals, '0')}`,
    });
  } catch (error) {
    return err(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// get_transaction
// ---------------------------------------------------------------------------

export async function getTransaction(
  client: PublicClient,
  txHash: string
): Promise<ToolResult> {
  if (!isHash(txHash)) {
    return err(makeError('INVALID_HASH', `"${txHash}" is not a valid transaction hash`, 'Provide a 0x-prefixed 66-character hex string'));
  }

  try {
    const tx = await client.getTransaction({ hash: txHash as `0x${string}` });
    if (!tx) {
      return err(makeError('NOT_FOUND', `Transaction ${txHash} not found`, 'Verify the hash is correct and the transaction has been broadcast'));
    }
    return ok(tx);
  } catch (error) {
    return err(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// get_transaction_receipt
// ---------------------------------------------------------------------------

export async function getTransactionReceipt(
  client: PublicClient,
  txHash: string
): Promise<ToolResult> {
  if (!isHash(txHash)) {
    return err(makeError('INVALID_HASH', `"${txHash}" is not a valid transaction hash`, 'Provide a 0x-prefixed 66-character hex string'));
  }

  try {
    const receipt = await client.getTransactionReceipt({ hash: txHash as `0x${string}` });
    if (!receipt) {
      return err(makeError('NOT_FOUND', `Receipt for ${txHash} not found — the transaction may be pending`, 'Wait for the transaction to be mined, then retry'));
    }
    return ok(receipt);
  } catch (error) {
    return err(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// get_block
// ---------------------------------------------------------------------------

export async function getBlock(
  client: PublicClient,
  blockIdentifier: string | number
): Promise<ToolResult> {
  try {
    const blockNumberOrTag =
      blockIdentifier === 'latest' || blockIdentifier === 'pending' || blockIdentifier === 'earliest'
        ? (blockIdentifier as 'latest' | 'pending' | 'earliest')
        : BigInt(blockIdentifier);

    const block = await client.getBlock(
      typeof blockNumberOrTag === 'bigint'
        ? { blockNumber: blockNumberOrTag }
        : { blockTag: blockNumberOrTag }
    );
    return ok(block);
  } catch (error) {
    return err(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// get_chain_info
// ---------------------------------------------------------------------------

export async function getChainInfo(
  client: PublicClient,
  config: NexusConfig
): Promise<ToolResult> {
  try {
    const [blockNumber, gasPrice, chainId] = await Promise.all([
      client.getBlockNumber(),
      client.getGasPrice(),
      client.getChainId(),
    ]);

    return ok({
      chainId: chainId.toString(),
      chainName: config.chainName,
      nativeToken: config.nativeToken,
      latestBlock: blockNumber.toString(),
      gasPriceWei: gasPrice.toString(),
      gasPriceGwei: (Number(gasPrice) / 1e9).toFixed(4),
      rpcUrl: config.rpcUrl,
      explorerUrl: config.explorerUrl,
    });
  } catch (error) {
    return err(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// read_contract
// ---------------------------------------------------------------------------

export async function readContract(
  client: PublicClient,
  contractAddress: string,
  abiJson: string,
  functionName: string,
  args: unknown[] = []
): Promise<ToolResult> {
  if (!isAddress(contractAddress)) {
    return err(makeError('INVALID_ADDRESS', `contractAddress "${contractAddress}" is not valid`, 'Provide a 0x-prefixed 42-character hex address'));
  }

  let abi: ReturnType<typeof parseAbi>;
  try {
    // Accept either a JSON array string or a human-readable ABI array
    const parsed: unknown = JSON.parse(abiJson);
    if (Array.isArray(parsed) && typeof parsed[0] === 'string') {
      abi = parseAbi(parsed as readonly string[]);
    } else {
      // It's already a full JSON ABI
      abi = parsed as ReturnType<typeof parseAbi>;
    }
  } catch {
    return err(makeError('INVALID_ABI', 'Could not parse ABI JSON', 'Provide a valid JSON array of ABI entries or an array of human-readable ABI strings'));
  }

  try {
    const result = await client.readContract({
      address: contractAddress as `0x${string}`,
      abi,
      functionName,
      args,
    });
    return ok({ result });
  } catch (error) {
    return err(classifyRpcError(error));
  }
}

// ---------------------------------------------------------------------------
// search_docs
// ---------------------------------------------------------------------------

export function searchDocs(llmsFullTxtContent: string, query: string): ToolResult {
  if (!query.trim()) {
    return err(makeError('INVALID_ADDRESS', 'Query cannot be empty', 'Provide a search term like "gas estimation" or "deploy contract"'));
  }

  const lines = llmsFullTxtContent.split('\n');
  const queryLower = query.toLowerCase();
  const terms = queryLower.split(/\s+/).filter(Boolean);

  // Collect lines that contain all query terms (case-insensitive)
  const matchingLines: Array<{ lineNumber: number; line: string }> = [];
  lines.forEach((line, index) => {
    const lineLower = line.toLowerCase();
    if (terms.every((term) => lineLower.includes(term))) {
      matchingLines.push({ lineNumber: index + 1, line });
    }
  });

  if (matchingLines.length === 0) {
    // Fallback: match any term
    lines.forEach((line, index) => {
      const lineLower = line.toLowerCase();
      if (terms.some((term) => lineLower.includes(term))) {
        matchingLines.push({ lineNumber: index + 1, line });
      }
    });
  }

  // Extract context windows (line + 2 before/after) and deduplicate
  const CONTEXT = 2;
  const snippets: string[] = [];
  const coveredLines = new Set<number>();

  for (const match of matchingLines.slice(0, 10)) {
    const start = Math.max(0, match.lineNumber - 1 - CONTEXT);
    const end = Math.min(lines.length - 1, match.lineNumber - 1 + CONTEXT);
    if (coveredLines.has(match.lineNumber)) continue;
    for (let i = start; i <= end; i++) coveredLines.add(i + 1);
    snippets.push(lines.slice(start, end + 1).join('\n'));
  }

  return ok({
    query,
    matchCount: matchingLines.length,
    snippets: snippets.slice(0, 5),
  });
}
