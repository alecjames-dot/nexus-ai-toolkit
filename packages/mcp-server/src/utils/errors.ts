/**
 * errors.ts — Structured error formatting for MCP tool responses
 *
 * Every tool returns errors in a consistent shape so AI agents can reason
 * about what went wrong and how to fix it.
 */

export type ErrorCode =
  | 'INVALID_ADDRESS'
  | 'INVALID_HASH'
  | 'INVALID_ABI'
  | 'INVALID_PRIVATE_KEY'
  | 'MISSING_PRIVATE_KEY'
  | 'INSUFFICIENT_BALANCE'
  | 'RPC_ERROR'
  | 'TRANSACTION_REVERTED'
  | 'GAS_ESTIMATION_FAILED'
  | 'CONTRACT_CALL_FAILED'
  | 'COMPILATION_FAILED'
  | 'DEPLOYMENT_FAILED'
  | 'FAUCET_ERROR'
  | 'NOT_FOUND'
  | 'UNKNOWN';

export interface StructuredError {
  error: {
    code: ErrorCode;
    message: string;
    suggestion: string;
  };
}

export function makeError(
  code: ErrorCode,
  message: string,
  suggestion: string
): StructuredError {
  return { error: { code, message, suggestion } };
}

export function formatToolError(structured: StructuredError): string {
  return JSON.stringify(structured, null, 2);
}

export function isNexusError(value: unknown): value is StructuredError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as Record<string, unknown>)['error'] === 'object'
  );
}

/**
 * Classify an unknown error thrown by viem or the network into a StructuredError.
 */
export function classifyRpcError(error: unknown): StructuredError {
  const message = error instanceof Error ? error.message : String(error);

  if (message.includes('insufficient funds') || message.includes('insufficient balance')) {
    return makeError(
      'INSUFFICIENT_BALANCE',
      message,
      'Get testnet NEX from https://faucet.nexus.xyz or use the request_testnet_funds tool, then retry'
    );
  }

  if (message.includes('nonce') && message.includes('low')) {
    return makeError(
      'RPC_ERROR',
      message,
      'Fetch the current nonce with get_transaction_count and pass it explicitly in your transaction'
    );
  }

  if (message.includes('execution reverted') || message.includes('revert')) {
    return makeError(
      'TRANSACTION_REVERTED',
      message,
      'The transaction would revert. Check your function arguments, access control, and contract state preconditions'
    );
  }

  if (message.includes('ECONNREFUSED') || message.includes('ETIMEDOUT') || message.includes('fetch')) {
    return makeError(
      'RPC_ERROR',
      message,
      'Cannot reach the Nexus RPC. Check NEXUS_RPC_URL and your network connection'
    );
  }

  if (message.includes('chain') && message.includes('mismatch')) {
    return makeError(
      'RPC_ERROR',
      message,
      'Chain ID mismatch. Ensure NEXUS_CHAIN_ID=3945 and your wallet is connected to Nexus Testnet'
    );
  }

  return makeError('RPC_ERROR', message, 'Check the RPC endpoint and your request parameters');
}
