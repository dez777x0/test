import { describe, expect, it } from 'vitest';
import { buildSessionBundle } from '../ui/sessionBundle';
import type { LogEntry } from '../core/logging/logger';

describe('session diagnostics bundle', () => {
  it('extracts phase timeline and reconnect telemetry plus snapshots', () => {
    const entries: LogEntry[] = [
      { ts: '2026-03-22T00:00:00.000Z', level: 'info', source: 'flash', phase: 'connect', message: 'Connecting transport', context: { percent: 5 } },
      { ts: '2026-03-22T00:00:01.000Z', level: 'warn', source: 'cli', message: 'reconnect', context: { attempt: 2, waitMs: 300, transport: 'WebSerialTransport' } },
      { ts: '2026-03-22T00:00:02.000Z', level: 'debug', source: 'serial-trace', message: 'tx', context: { bytes: 3, hex: '01 02 03' } }
    ];

    const bundle = buildSessionBundle(entries, {
      firmware: { sourceName: 'fw.bin', metadata: { chip: 'ESP32' } },
      diagnostics: [{ name: 'WebSerialTransport', available: true, wired: true, platform: 'windows', message: 'ok' }],
      selectedTransport: 'WebSerialTransport'
    });

    expect(bundle.phaseTimeline[0].phase).toBe('connect');
    expect(bundle.reconnectTelemetry[0].attempt).toBe(2);
    expect(bundle.firmwareSnapshot?.sourceName).toBe('fw.bin');
    expect(bundle.transportSnapshot?.selectedTransport).toBe('WebSerialTransport');
    expect(bundle.serialTrace[0].direction).toBe('tx');
  });

  it('supports optional sensitive-data scrubbing', () => {
    const entries: LogEntry[] = [
      {
        ts: '2026-03-22T00:00:00.000Z',
        level: 'info',
        source: 'ota',
        message: 'upload to https://elrs.local/update',
        context: { host: 'elrs.local' }
      }
    ];

    const bundle = buildSessionBundle(entries, {}, { scrubSensitive: true });
    expect(bundle.logs[0].message).toContain('[redacted-host');
    expect(String(bundle.logs[0].context?.host)).toBe('[redacted-label]');
  });
});
