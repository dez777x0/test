import { PermissionDeniedError, TransportUnavailableError } from '../errors/errors';
import type { Logger } from '../logging/logger';
import { detectPlatform, type ITransport, type TransportCapabilities } from './types';
import { shouldCaptureTrace, toRedactedHex } from '../logging/trace';

export class WebSerialTransport implements ITransport {
  readonly name = 'WebSerialTransport';
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private readonly nav: Navigator;

  constructor(private readonly logger: Logger, nav?: Navigator) {
    this.nav = nav ?? globalThis.navigator;
  }

  capabilities(): TransportCapabilities {
    const platform = detectPlatform(this.nav?.userAgent ?? 'unknown');
    const available = !!(this.nav as Navigator & { serial?: Serial })?.serial && platform !== 'ios';
    return {
      available,
      wired: true,
      platform,
      reason: available ? undefined : 'Web Serial unavailable in this browser/platform'
    };
  }


  getNativePort(): SerialPort | null {
    return this.port;
  }

  async connect(): Promise<void> {
    const serial = (this.nav as Navigator & { serial?: Serial }).serial;
    if (!serial) throw new TransportUnavailableError();
    try {
      this.port = await serial.requestPort();
      await this.port.open({ baudRate: 420000 });
      this.reader = this.port.readable?.getReader() ?? null;
      this.writer = this.port.writable?.getWriter() ?? null;
      this.logger.log({ level: 'info', source: this.name, message: 'serial port connected' });
    } catch (error) {
      throw new PermissionDeniedError(String(error));
    }
  }

  async disconnect(): Promise<void> {
    await this.reader?.cancel();
    this.reader?.releaseLock();
    this.writer?.releaseLock();
    await this.port?.close();
    this.port = null;
  }


  private captureTraceEnabled(): boolean {
    const value = globalThis.localStorage?.getItem('captureSerialTrace');
    return shouldCaptureTrace(value);
  }

  async read(): Promise<Uint8Array> {
    const chunk = await this.reader?.read();
    const value = chunk?.value ?? new Uint8Array();
    if (value.byteLength > 0 && this.captureTraceEnabled()) {
      this.logger.log({ level: 'debug', source: 'serial-trace', message: 'rx', context: { hex: toRedactedHex(value), bytes: value.byteLength } });
    }
    return value;
  }

  async write(data: Uint8Array | string): Promise<void> {
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    if (bytes.byteLength > 0 && this.captureTraceEnabled()) {
      this.logger.log({ level: 'debug', source: 'serial-trace', message: 'tx', context: { hex: toRedactedHex(bytes), bytes: bytes.byteLength } });
    }
    await this.writer?.write(bytes);
  }

  async readLine(delimiters = ['\n'], timeoutMs = 2000): Promise<string> {
    const start = Date.now();
    let aggregate = '';
    while (Date.now() - start < timeoutMs) {
      const chunk = await this.read();
      aggregate += new TextDecoder().decode(chunk);
      if (delimiters.some((d) => aggregate.includes(d))) return aggregate;
    }
    return aggregate;
  }

  async setDTR(value: boolean): Promise<void> {
    await this.port?.setSignals({ dataTerminalReady: value });
  }

  async setRTS(value: boolean): Promise<void> {
    await this.port?.setSignals({ requestToSend: value });
  }
}
