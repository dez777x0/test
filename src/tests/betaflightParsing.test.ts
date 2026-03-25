import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { detectRxUartFromSerialTable, parseBetaflightCliTranscript } from '../core/passthrough/betaflight';

describe('betaflight CLI parser', () => {
  const transcript = readFileSync('src/tests/fixtures/betaflight_cli.txt', 'utf8');

  it('extracts serialrx settings', () => {
    const parsed = parseBetaflightCliTranscript(transcript);
    expect(parsed.serialrx_provider).toBe('CRSF');
    expect(parsed.serialrx_halfduplex).toBe('OFF');
  });

  it('finds RX UART from serial table', () => {
    expect(detectRxUartFromSerialTable(transcript)).toBe(0);
  });
});
