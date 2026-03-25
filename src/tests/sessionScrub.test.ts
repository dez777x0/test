import { describe, expect, it } from 'vitest';
import { scrubSessionBundle } from '../ui/sessionScrub';
import type { SessionBundle } from '../ui/sessionBundle';

describe('session bundle scrubber', () => {
  it('redacts host/ip and user labels', () => {
    const bundle: SessionBundle = {
      createdAt: '2026-03-23T00:00:00.000Z',
      phaseTimeline: [{ phase: 'connect', ts: '2026-03-23T00:00:00.000Z' }],
      reconnectTelemetry: [],
      serialTrace: [],
      logs: [
        {
          ts: '2026-03-23T00:00:00.000Z',
          level: 'info',
          source: 'ota',
          message: 'POST http://10.0.0.1/update',
          context: { host: 'elrs.local', deviceName: 'PilotRX' }
        }
      ]
    };

    const scrubbed = scrubSessionBundle(bundle);
    const log = scrubbed.logs[0];
    expect(log.message).toContain('[redacted-host');
    expect(String(log.context?.host)).toBe('[redacted-label]');
    expect(String(log.context?.deviceName)).toBe('[redacted-label]');
  });
});
