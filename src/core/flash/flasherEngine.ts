import { TargetMismatchError, TransportUnavailableError, VerificationFailedError } from '../errors/errors';
import type { FirmwarePackage } from '../firmware/types';
import type { Logger } from '../logging/logger';
import type { ITransport } from '../transports/types';
import { detectChip } from '../detectors/chipDetector';
import { enterBootloader, type ResetStrategy } from '../bootloader/entry';
import { EspFlasher, type EspFlasherConfig } from './espFlasher';
import { validateFirmwareAgainstChip } from './validation';
import { WebSerialTransport } from '../transports/webSerialTransport';

export interface FlashOptions {
  forceFlash?: boolean;
  erase?: boolean;
  verify?: boolean;
  resetStrategy?: ResetStrategy;
  writeBlockSize?: number;
  espBaudRate?: number;
  espFlashMode?: string;
  espFlashFreq?: string;
  espFlashSize?: string;
  espCompress?: boolean;
}

export interface FlashProgress {
  phase: 'connect' | 'detect chip' | 'enter passthrough' | 'enter bootloader' | 'flash' | 'verify' | 'reboot';
  percent: number;
  detail: string;
}

export class FlasherEngine {
  constructor(private readonly logger: Logger) {}

  private getEspConfig(options: FlashOptions): EspFlasherConfig {
    return {
      baudRate: options.espBaudRate ?? 460800,
      flashSize: options.espFlashSize ?? 'keep',
      flashMode: options.espFlashMode ?? 'keep',
      flashFreq: options.espFlashFreq ?? 'keep',
      compress: options.espCompress ?? true,
      eraseAll: options.erase ?? false
    };
  }

  private async flashMockTransport(
    transport: ITransport,
    firmware: FirmwarePackage,
    options: FlashOptions,
    onProgress: (progress: FlashProgress) => void
  ): Promise<void> {
    this.emitProgress(onProgress, { phase: 'detect chip', percent: 15, detail: 'Detecting chip' });
    const detectedChip = await detectChip(transport);
    validateFirmwareAgainstChip(firmware, detectedChip, { forceFlash: options.forceFlash ?? false });

    this.emitProgress(onProgress, { phase: 'enter bootloader', percent: 30, detail: 'Entering bootloader' });
    await enterBootloader(transport, this.logger, options.resetStrategy ?? 'default_reset');

    const totalBytes = firmware.segments.reduce((sum, segment) => sum + segment.data.byteLength, 0);
    const blockSize = options.writeBlockSize ?? 1024;
    let written = 0;

    for (const segment of firmware.segments) {
      for (let offset = 0; offset < segment.data.byteLength; offset += blockSize) {
        const block = segment.data.slice(offset, offset + blockSize);
        await transport.write(block);
        written += block.byteLength;
        this.emitProgress(onProgress, { phase: 'flash', percent: 30 + Math.floor((written / totalBytes) * 55), detail: `${segment.name}@0x${segment.address.toString(16)}` });
      }
    }

    if (options.verify ?? true) {
      this.emitProgress(onProgress, { phase: 'verify', percent: 90, detail: 'Verifying checksum' });
      await transport.write('verify\n');
      const verifyLine = await transport.readLine(['OK', 'FAIL'], 1500);
      if (!verifyLine.includes('OK')) throw new VerificationFailedError();
    }

    this.emitProgress(onProgress, { phase: 'reboot', percent: 98, detail: 'Rebooting device' });
    await transport.write('reboot\n');
    await transport.disconnect();
    this.emitProgress(onProgress, { phase: 'reboot', percent: 100, detail: 'Flash complete' });
  }

  private emitProgress(onProgress: (progress: FlashProgress) => void, progress: FlashProgress): void {
    onProgress(progress);
    this.logger.log({ level: 'info', source: 'flash', phase: progress.phase, message: progress.detail, context: { percent: progress.percent } });
  }

  async flash(
    transport: ITransport,
    firmware: FirmwarePackage,
    options: FlashOptions,
    onProgress: (progress: FlashProgress) => void
  ): Promise<void> {
    this.emitProgress(onProgress, { phase: 'connect', percent: 5, detail: 'Connecting transport' });
    await transport.connect();

    if (transport instanceof WebSerialTransport) {
      this.emitProgress(onProgress, { phase: 'detect chip', percent: 20, detail: 'Detecting chip via esptool-js' });
      const nativePort = transport.getNativePort();
      if (!nativePort) throw new TargetMismatchError('Serial port unavailable after connect');

      const espFlasher = new EspFlasher(this.logger, this.getEspConfig(options));
      const result = await espFlasher.flash(nativePort, firmware, options.verify ?? true, options.forceFlash ?? false);
      validateFirmwareAgainstChip(firmware, result.chipName, { forceFlash: options.forceFlash ?? false });
      if ((options.verify ?? true) && !result.verified) {
        throw new VerificationFailedError('esptool verify phase failed');
      }

      this.emitProgress(onProgress, { phase: 'reboot', percent: 100, detail: 'Flash complete' });
      return;
    }

    if (transport.name === 'MockTransport') {
      await this.flashMockTransport(transport, firmware, options, onProgress);
      return;
    }

    throw new TransportUnavailableError(
      `Wired flashing for ${transport.name} is not production-enabled in this build. Use WebSerial, OTA/Wi-Fi, or native wrapper bridge.`
    );
  }
}
