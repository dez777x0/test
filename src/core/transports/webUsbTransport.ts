import { TransportUnavailableError } from '../errors/errors';
import type { Logger } from '../logging/logger';
import { detectPlatform, type ITransport, type TransportCapabilities } from './types';

export class WebUSBTransport implements ITransport {
  readonly name = 'WebUSBTransport';
  private device: USBDevice | null = null;
  private readonly nav: Navigator;

  constructor(private readonly logger: Logger, nav?: Navigator) {
    this.nav = nav ?? globalThis.navigator;
  }

  capabilities(): TransportCapabilities {
    const platform = detectPlatform(this.nav?.userAgent ?? 'unknown');
    const available = !!this.nav?.usb && platform !== 'ios';
    return { available, wired: true, platform, reason: available ? undefined : 'WebUSB unavailable in this browser/platform' };
  }

  async connect(): Promise<void> {
    if (!this.nav?.usb) throw new TransportUnavailableError();
    this.device = await this.nav.usb.requestDevice({ filters: [] });
    await this.device.open();
    this.logger.log({ level: 'info', source: this.name, message: `usb connected ${this.device.productName ?? 'device'}` });
  }

  async disconnect(): Promise<void> { await this.device?.close(); this.device = null; }
  async read(): Promise<Uint8Array> { return new Uint8Array(); }
  async write(): Promise<void> { return; }
  async readLine(): Promise<string> { return ''; }
  async setDTR(): Promise<void> { return; }
  async setRTS(): Promise<void> { return; }
}
