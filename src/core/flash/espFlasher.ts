import { After, ESPLoader, type FlashOptions, Transport as EspTransport } from 'esptool-js';
import { ChipMismatchError, VerificationFailedError } from '../errors/errors';
import type { FirmwarePackage } from '../firmware/types';
import type { Logger } from '../logging/logger';

export interface EspFlasherConfig {
  baudRate: number;
  flashSize: string;
  flashMode: string;
  flashFreq: string;
  compress: boolean;
  eraseAll: boolean;
}

export interface EspLoaderLike {
  main(mode?: 'default_reset' | 'no_reset'): Promise<string>;
  runStub(): Promise<unknown>;
  eraseFlash(): Promise<number | Uint8Array>;
  writeFlash(options: FlashOptions): Promise<void>;
  flashMd5sum(addr: number, size: number): Promise<string>;
  after(mode?: After): Promise<void>;
}

export interface EspFlasherResult {
  chipName: string;
  verified: boolean;
}

export type EspLoaderFactory = (port: SerialPort, logger: Logger, config: EspFlasherConfig) => EspLoaderLike;

function toBinaryString(data: Uint8Array): string {
  let out = '';
  for (let i = 0; i < data.length; i += 1) {
    out += String.fromCharCode(data[i]);
  }
  return out;
}

async function md5Hex(data: Uint8Array): Promise<string> {
  try {
    const hash = await crypto.subtle.digest('MD5', Uint8Array.from(data));
    return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    throw new VerificationFailedError('MD5 not available in this browser for flash verification');
  }
}

function normalizeDetectedChip(raw: string): string {
  const map: Record<string, string> = {
    'esp32-s3': 'ESP32-S3',
    'esp32-c3': 'ESP32-C3',
    esp8285: 'ESP8285',
    esp8266: 'ESP8266',
    esp32: 'ESP32'
  };
  const lower = raw.toLowerCase();
  const key = Object.keys(map).find((entry) => lower.includes(entry));
  return key ? map[key] : 'UNKNOWN';
}

export function createEspLoader(port: SerialPort, logger: Logger, config: EspFlasherConfig): EspLoaderLike {
  const terminal = {
    clean: () => undefined,
    writeLine: (data: string) => logger.log({ level: 'debug', source: 'esptool', message: data }),
    write: (data: string) => logger.log({ level: 'debug', source: 'esptool', message: data })
  };
  const transport = new EspTransport(port, false);
  return new ESPLoader({
    transport,
    baudrate: config.baudRate,
    romBaudrate: 115200,
    terminal,
    debugLogging: false
  });
}

export class EspFlasher {
  constructor(
    private readonly logger: Logger,
    private readonly config: EspFlasherConfig,
    private readonly loaderFactory: EspLoaderFactory = createEspLoader
  ) {}

  async probeChip(port: SerialPort): Promise<string> {
    const loader = this.loaderFactory(port, this.logger, this.config);
    const chipName = await loader.main('default_reset');
    return normalizeDetectedChip(chipName);
  }

  async flash(port: SerialPort, firmware: FirmwarePackage, verify: boolean, forceFlash = false): Promise<EspFlasherResult> {
    const loader = this.loaderFactory(port, this.logger, this.config);
    const chipNameRaw = await loader.main('default_reset');
    const chipName = normalizeDetectedChip(chipNameRaw);

    if (firmware.metadata.chip && firmware.metadata.chip !== chipName && !forceFlash) {
      throw new ChipMismatchError(`${firmware.metadata.chip} firmware on ${chipName}`);
    }

    await loader.runStub();

    if (this.config.eraseAll) {
      await loader.eraseFlash();
      this.logger.log({ level: 'info', source: 'esptool', message: 'erase_flash complete' });
    }

    await loader.writeFlash({
      fileArray: firmware.segments.map((segment) => ({ data: toBinaryString(segment.data), address: segment.address })),
      flashSize: this.config.flashSize,
      flashMode: this.config.flashMode,
      flashFreq: this.config.flashFreq,
      eraseAll: this.config.eraseAll,
      compress: this.config.compress
    });

    let verified = true;
    if (verify) {
      for (const segment of firmware.segments) {
        const expected = await md5Hex(segment.data);
        const actual = (await loader.flashMd5sum(segment.address, segment.data.byteLength)).toLowerCase();
        if (expected !== actual) {
          verified = false;
          throw new VerificationFailedError(`Segment ${segment.name} MD5 mismatch`);
        }
      }
    }

    await loader.after('hard_reset');
    return { chipName, verified };
  }
}
