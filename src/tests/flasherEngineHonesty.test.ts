import { describe, expect, it } from 'vitest';
import { FlasherEngine } from '../core/flash/flasherEngine';
import { MemoryLogger } from '../core/logging/logger';
import type { ITransport } from '../core/transports/types';
import { TransportUnavailableError } from '../core/errors/errors';
import type { FirmwarePackage } from '../core/firmware/types';

class FakeWebUsbTransport implements ITransport {
  readonly name = 'WebUSBTransport';
  capabilities() { return { available: true, wired: true, platform: 'windows' as const }; }
  async connect() { return; }
  async disconnect() { return; }
  async read() { return new Uint8Array(); }
  async write() { return; }
  async readLine() { return ''; }
  async setDTR() { return; }
  async setRTS() { return; }
}

const fw: FirmwarePackage = {
  sourceName: 'f.bin',
  metadata: { chip: 'ESP32' },
  segments: [{ name: 'f.bin', address: 0, data: new Uint8Array([1]), sha256: 'a', md5: 'b' }]
};

describe('FlasherEngine transport honesty', () => {
  it('rejects non-webserial wired transports in production build', async () => {
    const engine = new FlasherEngine(new MemoryLogger());
    await expect(engine.flash(new FakeWebUsbTransport(), fw, {}, () => void 0)).rejects.toBeInstanceOf(TransportUnavailableError);
  });
});
