import { describe, expect, it } from 'vitest';
import { FlasherEngine } from '../core/flash/flasherEngine';
import { MemoryLogger } from '../core/logging/logger';
import { MockTransport } from '../core/transports/mockTransport';
import type { FirmwarePackage } from '../core/firmware/types';
import { ChipMismatchError } from '../core/errors/errors';

function firmware(chip: 'ESP32' | 'ESP32-C3'): FirmwarePackage {
  return {
    sourceName: 'fw.bin',
    metadata: { chip },
    segments: [{ name: 'fw.bin', address: 0, data: new Uint8Array([1, 2, 3]), sha256: 'a', md5: 'b' }]
  };
}

describe('chip mismatch and force flash', () => {
  it('blocks mismatch without force', async () => {
    const logger = new MemoryLogger();
    const transport = new MockTransport(logger, ['ESP32-C3\n']);
    const engine = new FlasherEngine(logger);

    await expect(engine.flash(transport, firmware('ESP32'), {}, () => void 0)).rejects.toBeInstanceOf(ChipMismatchError);
  });

  it('allows mismatch with force', async () => {
    const logger = new MemoryLogger();
    const transport = new MockTransport(logger, ['ESP32-C3\n', 'SYNC', 'OK']);
    const engine = new FlasherEngine(logger);

    await expect(engine.flash(transport, firmware('ESP32'), { forceFlash: true }, () => void 0)).resolves.toBeUndefined();
  });
});
