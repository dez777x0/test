import { describe, expect, it } from 'vitest';
import { EspFlasher, type EspFlasherConfig, type EspLoaderLike } from '../core/flash/espFlasher';
import { MemoryLogger } from '../core/logging/logger';
import type { FirmwarePackage } from '../core/firmware/types';

const config: EspFlasherConfig = {
  baudRate: 460800,
  flashSize: 'keep',
  flashMode: 'keep',
  flashFreq: 'keep',
  compress: true,
  eraseAll: true
};

const firmware: FirmwarePackage = {
  sourceName: 'fw.bin',
  metadata: { chip: 'ESP32' },
  segments: [{ name: 'fw.bin', address: 0x1000, data: new Uint8Array([1, 2, 3]), sha256: 'x', md5: 'y' }]
};

function loaderStub(): EspLoaderLike {
  return {
    main: async () => 'ESP32',
    runStub: async () => undefined,
    eraseFlash: async () => 1,
    writeFlash: async () => undefined,
    flashMd5sum: async () => '5289df737df57326fcdd22597afb1fac',
    after: async () => undefined
  };
}

describe('EspFlasher', () => {
  it('runs erase/write/reset flow through loader', async () => {
    const logger = new MemoryLogger();
    const flasher = new EspFlasher(logger, config, () => loaderStub());
    const result = await flasher.flash({} as SerialPort, firmware, false);
    expect(result.chipName).toBe('ESP32');
    expect(result.verified).toBe(true);
  });
});
