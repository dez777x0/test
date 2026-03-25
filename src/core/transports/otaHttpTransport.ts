import { OtaUploadFailedError } from '../errors/errors';
import type { Logger } from '../logging/logger';
import { detectPlatform, type ITransport, type TransportCapabilities } from './types';

export interface OtaUploader {
  upload(url: string, file: Blob, onProgress?: (percent: number) => void): Promise<void>;
}

class BrowserOtaUploader implements OtaUploader {
  async upload(url: string, file: Blob, onProgress?: (percent: number) => void): Promise<void> {
    if (typeof XMLHttpRequest !== 'undefined') {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);
        xhr.upload.onprogress = (event) => {
          if (!onProgress || !event.lengthComputable) return;
          onProgress(Math.round((event.loaded / event.total) * 100));
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new OtaUploadFailedError(`HTTP ${xhr.status}`));
        };
        xhr.onerror = () => reject(new OtaUploadFailedError('Network error during OTA upload'));
        const form = new FormData();
        form.append('firmware', file, 'firmware.bin');
        xhr.send(form);
      });
      return;
    }

    const form = new FormData();
    form.append('firmware', file, 'firmware.bin');
    const response = await fetch(url, { method: 'POST', body: form });
    if (!response.ok) throw new OtaUploadFailedError(`HTTP ${response.status}`);
    onProgress?.(100);
  }
}

export class OtaHttpTransport implements ITransport {
  readonly name = 'OtaHttpTransport';
  private readonly queue: Uint8Array[] = [];
  private readonly userAgent: string;

  constructor(
    private readonly logger: Logger,
    private readonly host = 'http://10.0.0.1',
    nav?: Navigator,
    private readonly uploader: OtaUploader = new BrowserOtaUploader()
  ) {
    this.userAgent = nav?.userAgent ?? globalThis.navigator?.userAgent ?? 'unknown';
  }

  capabilities(): TransportCapabilities {
    return { available: true, wired: false, platform: detectPlatform(this.userAgent) };
  }

  async connect(): Promise<void> {
    this.logger.log({ level: 'info', source: this.name, message: `OTA endpoint ${this.host}` });
  }

  async probeEndpoint(): Promise<void> {
    try {
      const response = await fetch(this.host, { method: 'GET' });
      if (!response.ok) throw new OtaUploadFailedError(`Endpoint probe failed HTTP ${response.status}`);
    } catch (error) {
      throw new OtaUploadFailedError(`Endpoint probe failed: ${String(error)}`);
    }
  }

  async uploadFirmware(file: Blob, onProgress?: (percent: number) => void): Promise<void> {
    await this.uploader.upload(`${this.host}/update`, file, onProgress);
    this.logger.log({ level: 'info', source: this.name, message: 'OTA upload finished' });
  }

  async disconnect(): Promise<void> { return; }
  async read(): Promise<Uint8Array> { return this.queue.shift() ?? new Uint8Array(); }
  async write(data: Uint8Array | string): Promise<void> { this.queue.push(typeof data === 'string' ? new TextEncoder().encode(data) : data); }
  async readLine(): Promise<string> { const next = this.queue.shift(); return next ? new TextDecoder().decode(next) : ''; }
  async setDTR(): Promise<void> { return; }
  async setRTS(): Promise<void> { return; }
}
