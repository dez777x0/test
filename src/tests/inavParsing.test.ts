import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { detectInavRxUart, parseInavTranscript } from '../core/passthrough/inav';

describe('inav CLI parser', () => {
  const transcript = readFileSync('src/tests/fixtures/inav_cli.txt', 'utf8');

  it('extracts version from banner', () => {
    expect(parseInavTranscript(transcript).version).toBe('7.1.0');
  });

  it('detects RX serial uart', () => {
    expect(detectInavRxUart(transcript)).toBe(2);
  });
});
