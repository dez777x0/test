import { TransportUnavailableError } from '../errors/errors';
import type { Logger } from '../logging/logger';
import { detectPlatform, type ITransport, type TransportCapabilities } from './types';

interface NativeBridge {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  read(): Promise<string>;
  write(payload: string): Promise<void>;
  setDTR(value: boolean): Promise<void>;
  setRTS(value: boolean): Promise<void>;
}

declare global {
  interface Window {
    NativeFlasherBridge?: NativeBridge;
  }
}

export class NativeBridgeTransport implements ITransport {
  readonly name = 'NativeBridgeTransport';
  private readonly win?: Window;
  private readonly ua: string;

  constructor(private readonly logger: Logger, win?: Window, ua?: string) {
    this.win = win ?? globalThis.window;
    this.ua = ua ?? globalThis.navigator?.userAgent ?? 'unknown';
  }

  capabilities(): TransportCapabilities {
    const platform = detectPlatform(this.ua);
    return {
      available: !!this.win?.NativeFlasherBridge,
      wired: true,
      platform,
      reason: this.win?.NativeFlasherBridge ? undefined : 'No native bridge object present'
    };
  }

  private get bridge(): NativeBridge {
    if (!this.win?.NativeFlasherBridge) throw new TransportUnavailableError('Native bridge unavailable');
    return this.win.NativeFlasherBridge;
  }

  async connect(): Promise<void> { await this.bridge.connect(); this.logger.log({ level: 'info', source: this.name, message: 'bridge connected' }); }
  async disconnect(): Promise<void> { await this.bridge.disconnect(); }
  async read(): Promise<Uint8Array> { return new TextEncoder().encode(await this.bridge.read()); }
  async write(data: Uint8Array | string): Promise<void> { await this.bridge.write(typeof data === 'string' ? data : new TextDecoder().decode(data)); }
  async readLine(delimiters = ['\n'], timeoutMs = 2500): Promise<string> {
    const start = Date.now();
    let line = '';
    while (Date.now() - start < timeoutMs) {
      line += await this.bridge.read();
      if (delimiters.some((d) => line.includes(d))) return line;
    }
    return line;
  }
  async setDTR(value: boolean): Promise<void> { await this.bridge.setDTR(value); }
  async setRTS(value: boolean): Promise<void> { await this.bridge.setRTS(value); }
}
