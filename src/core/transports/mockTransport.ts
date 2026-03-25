import { DeviceDisconnectedError } from '../errors/errors';
import type { Logger } from '../logging/logger';
import type { ITransport, TransportCapabilities } from './types';

export class MockTransport implements ITransport {
  readonly name = 'MockTransport';
  private connected = false;
  private readonly inBuffer: string[] = [];
  private readonly outBuffer: string[] = [];

  constructor(private readonly logger: Logger, initialInput: string[] = []) {
    this.inBuffer = [...initialInput];
  }

  capabilities(): TransportCapabilities {
    return { available: true, wired: true, platform: 'unknown' };
  }

  pushInput(line: string): void {
    this.inBuffer.push(line);
  }

  getWrites(): string[] {
    return [...this.outBuffer];
  }

  async connect(): Promise<void> {
    this.connected = true;
    this.logger.log({ level: 'info', source: this.name, message: 'connected' });
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    this.logger.log({ level: 'info', source: this.name, message: 'disconnected' });
  }

  async read(): Promise<Uint8Array> {
    if (!this.connected) throw new DeviceDisconnectedError();
    const item = this.inBuffer.shift() ?? '';
    return new TextEncoder().encode(item);
  }

  async write(data: Uint8Array | string): Promise<void> {
    if (!this.connected) throw new DeviceDisconnectedError();
    const str = typeof data === 'string' ? data : new TextDecoder().decode(data);
    this.outBuffer.push(str);
    this.logger.log({ level: 'debug', source: this.name, message: `write: ${str}` });
  }

  async readLine(): Promise<string> {
    if (!this.connected) throw new DeviceDisconnectedError();
    return this.inBuffer.shift() ?? '';
  }

  async setDTR(value: boolean): Promise<void> {
    this.logger.log({ level: 'debug', source: this.name, message: `setDTR=${value}` });
  }

  async setRTS(value: boolean): Promise<void> {
    this.logger.log({ level: 'debug', source: this.name, message: `setRTS=${value}` });
  }
}
