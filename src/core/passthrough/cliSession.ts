import { CliPromptNotFoundError, DeviceDisconnectedError } from '../errors/errors';
import type { Logger } from '../logging/logger';
import type { ITransport } from '../transports/types';

export interface CliReadOptions {
  promptPatterns: RegExp[];
  timeoutMs: number;
  maxChunks: number;
  allowGarbage: boolean;
  stripAnsi: boolean;
}

export interface PortRecoveryOptions {
  maxReconnectAttempts: number;
  initialBackoffMs: number;
  onTelemetry?: (event: { label: string; attempt: number; waitMs: number; transport: string }) => void;
}

const DEFAULT_OPTIONS: CliReadOptions = {
  promptPatterns: [/#\s?$/, />\s?$/],
  timeoutMs: 1200,
  maxChunks: 8,
  allowGarbage: true,
  stripAnsi: true
};

const DEFAULT_RECOVERY: PortRecoveryOptions = {
  maxReconnectAttempts: 3,
  initialBackoffMs: 150
};

export function recoveryPolicyForTransport(transport: ITransport): PortRecoveryOptions {
  if (transport.name === 'NativeBridgeTransport') {
    return { maxReconnectAttempts: 5, initialBackoffMs: 250 };
  }
  if (transport.name === 'WebSerialTransport') {
    return { maxReconnectAttempts: 3, initialBackoffMs: 150 };
  }
  return { maxReconnectAttempts: 2, initialBackoffMs: 120 };
}

function normalizeChunk(chunk: string, stripAnsi: boolean): string {
  if (!stripAnsi) return chunk;
  return chunk.replace(/\x1B\[[0-9;]*[A-Za-z]/g, '');
}

export async function readCliUntilPrompt(
  transport: ITransport,
  logger: Logger,
  options: Partial<CliReadOptions> = {}
): Promise<string> {
  const cfg = { ...DEFAULT_OPTIONS, ...options };
  let transcript = '';

  for (let i = 0; i < cfg.maxChunks; i += 1) {
    const rawChunk = await transport.readLine(['#', '>'], cfg.timeoutMs);
    if (!rawChunk) continue;
    const chunk = normalizeChunk(rawChunk, cfg.stripAnsi);
    transcript += chunk;

    if (!cfg.allowGarbage && /\x00/.test(chunk)) {
      logger.log({ level: 'warn', source: 'cli', message: 'nul-bytes seen in CLI stream' });
    }

    if (cfg.promptPatterns.some((pattern) => pattern.test(transcript))) {
      return transcript;
    }
  }

  throw new CliPromptNotFoundError('Unable to recover CLI prompt from transcript stream');
}

export async function withRetry<T>(
  action: () => Promise<T>,
  logger: Logger,
  label: string,
  maxAttempts = 3,
  backoffMs = 150
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await action();
    } catch (error) {
      lastError = error;
      logger.log({ level: 'warn', source: 'cli', message: `${label} failed attempt ${attempt}/${maxAttempts}` });
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs * attempt));
      }
    }
  }
  throw lastError;
}

export async function withPortRecovery<T>(
  action: () => Promise<T>,
  transport: ITransport,
  logger: Logger,
  label: string,
  options: Partial<PortRecoveryOptions> = {}
): Promise<T> {
  const cfg = { ...DEFAULT_RECOVERY, ...recoveryPolicyForTransport(transport), ...options };
  let reconnectAttempt = 0;

  while (true) {
    try {
      return await action();
    } catch (error) {
      if (!(error instanceof DeviceDisconnectedError)) throw error;
      reconnectAttempt += 1;

      if (reconnectAttempt > cfg.maxReconnectAttempts) {
        logger.log({ level: 'error', source: 'cli', message: `${label}: reconnect budget exhausted`, context: { transport: transport.name } });
        throw error;
      }

      const waitMs = cfg.initialBackoffMs * reconnectAttempt;
      cfg.onTelemetry?.({ label, attempt: reconnectAttempt, waitMs, transport: transport.name });
      logger.log({
        level: 'warn',
        source: 'cli',
        message: `${label}: port disconnected, reconnect attempt ${reconnectAttempt}/${cfg.maxReconnectAttempts} in ${waitMs}ms`,
        context: { transport: transport.name, attempt: reconnectAttempt, waitMs }
      });
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      await transport.connect();
    }
  }
}
