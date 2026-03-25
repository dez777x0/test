import { describe, expect, it } from 'vitest';
import { MemoryLogger } from '../core/logging/logger';
import { MockTransport } from '../core/transports/mockTransport';
import { buildTransportDiagnostics, platformHint } from '../core/transports/diagnostics';

describe('transport diagnostics', () => {
  it('reports availability list', () => {
    const logger = new MemoryLogger();
    const diagnostics = buildTransportDiagnostics([new MockTransport(logger)]);
    expect(diagnostics[0].available).toBe(true);
    expect(diagnostics[0].message).toContain('Wired transport available');
  });

  it('returns fallback hint when no wired transport', () => {
    const hint = platformHint([
      { name: 'OtaHttpTransport', available: true, wired: false, platform: 'ios', message: 'Wireless transport available' }
    ]);
    expect(hint).toContain('iOS browser');
  });
});
