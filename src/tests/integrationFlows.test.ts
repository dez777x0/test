import { describe, expect, it } from 'vitest';
import { FlasherEngine } from '../core/flash/flasherEngine';
import { MemoryLogger } from '../core/logging/logger';
import { MockTransport } from '../core/transports/mockTransport';
import type { FirmwarePackage } from '../core/firmware/types';
import { enterBetaflightPassthrough } from '../core/passthrough/betaflight';
import { enterInavPassthrough } from '../core/passthrough/inav';
import { OtaHttpTransport } from '../core/transports/otaHttpTransport';

const fw: FirmwarePackage = {
  sourceName: 'f.bin',
  metadata: { chip: 'ESP32' },
  segments: [{ name: 'f.bin', address: 0, data: new Uint8Array([1, 2, 3, 4]), sha256: 'a', md5: 'b' }]
};

describe('happy-path integrations', () => {
  it('direct UART flashes', async () => {
    const logger = new MemoryLogger();
    const transport = new MockTransport(logger, ['ESP32\n', 'SYNC', 'OK']);
    const engine = new FlasherEngine(logger);
    await expect(engine.flash(transport, fw, {}, () => void 0)).resolves.toBeUndefined();
  });

  it('enters betaflight passthrough', async () => {
    const logger = new MemoryLogger();
    const transport = new MockTransport(logger, ['#', '#\nserialrx_provider = CRSF\nserialrx_inverted = OFF\nserialrx_halfduplex = OFF\nserial 0 64\n# ', 'BOOT']);
    await transport.connect();
    await enterBetaflightPassthrough(transport, logger);
    expect(transport.getWrites().join(' ')).toContain('serialpassthrough 0 420000 rxtx');
  });

  it('enters inav passthrough', async () => {
    const logger = new MemoryLogger();
    const transport = new MockTransport(logger, ['#', 'INAV/7.1.0\nserial 2 1 115200 115200 64\n# ', 'BOOT']);
    await transport.connect();
    await enterInavPassthrough(transport, logger);
    expect(transport.getWrites().join(' ')).toContain('serialpassthrough 2 420000 rxtx');
  });

  it('OTA upload happy path', async () => {
    const logger = new MemoryLogger();
    globalThis.fetch = (async () => new Response(null, { status: 200 })) as typeof fetch;
    const ota = new OtaHttpTransport(logger, 'http://10.0.0.1');
    await ota.connect();
    await expect(ota.uploadFirmware(new Blob([new Uint8Array([1])]))).resolves.toBeUndefined();
  });
});
