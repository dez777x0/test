import { describe, expect, it } from 'vitest';
import { DeviceDisconnectedError } from '../core/errors/errors';
import { MemoryLogger } from '../core/logging/logger';
import { MockTransport } from '../core/transports/mockTransport';
import { readCliUntilPrompt, recoveryPolicyForTransport, withPortRecovery, withRetry } from '../core/passthrough/cliSession';
import type { ITransport } from '../core/transports/types';

describe('cli session state helpers', () => {
  it('recovers prompt after garbage chunks', async () => {
    const logger = new MemoryLogger();
    const transport = new MockTransport(logger, ['\u0000\u0000garbage', 'noise', '\u001b[31mok\u001b[0m\n# ']);
    await transport.connect();
    const transcript = await readCliUntilPrompt(transport, logger, { maxChunks: 5 });
    expect(transcript).toContain('#');
    expect(transcript).not.toContain('\u001b[31m');
  });

  it('retries action with backoff policy', async () => {
    const logger = new MemoryLogger();
    let attempts = 0;
    const value = await withRetry(async () => {
      attempts += 1;
      if (attempts < 3) throw new Error('not yet');
      return 'done';
    }, logger, 'test-action', 3, 1);

    expect(value).toBe('done');
    expect(attempts).toBe(3);
  });

  it('recovers after disconnect on second attempt', async () => {
    const logger = new MemoryLogger();
    const transport = new MockTransport(logger);
    let disconnectedCount = 0;
    const telemetry: Array<{ attempt: number; waitMs: number; transport: string; label: string }> = [];

    const result = await withPortRecovery(async () => {
      if (disconnectedCount < 2) {
        disconnectedCount += 1;
        throw new DeviceDisconnectedError();
      }
      return 'recovered';
    }, transport, logger, 'recovery-test', { maxReconnectAttempts: 3, initialBackoffMs: 1, onTelemetry: (event) => telemetry.push(event) });

    expect(result).toBe('recovered');
    expect(telemetry.length).toBe(2);
  });

  it('fails when reconnect budget exhausted', async () => {
    const logger = new MemoryLogger();
    const transport = new MockTransport(logger);

    await expect(withPortRecovery(async () => {
      throw new DeviceDisconnectedError();
    }, transport, logger, 'recovery-budget', { maxReconnectAttempts: 1, initialBackoffMs: 1 })).rejects.toBeInstanceOf(DeviceDisconnectedError);
  });

  it('returns policy by transport name', () => {
    const policy = recoveryPolicyForTransport({ name: 'NativeBridgeTransport' } as unknown as ITransport);
    expect(policy.maxReconnectAttempts).toBe(5);
  });
});
