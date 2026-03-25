import { describe, expect, it } from 'vitest';
import { shouldCaptureTrace, toRedactedHex } from '../core/logging/trace';

describe('serial trace redaction', () => {
  it('redacts bytes beyond configured max', () => {
    const bytes = new Uint8Array(Array.from({ length: 10 }, (_, i) => i));
    const output = toRedactedHex(bytes, { maxBytes: 4 });
    expect(output).toContain('00 01 02 03');
    expect(output).toContain('redacted');
  });

  it('supports opt-out flag', () => {
    expect(shouldCaptureTrace('false')).toBe(false);
    expect(shouldCaptureTrace('true')).toBe(true);
  });
});
