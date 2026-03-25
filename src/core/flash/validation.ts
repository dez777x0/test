import { ChipMismatchError, TargetMismatchError } from '../errors/errors';
import type { FirmwarePackage } from '../firmware/types';

export interface ValidationOptions {
  forceFlash: boolean;
}

export function validateFirmwareAgainstChip(
  firmware: FirmwarePackage,
  detectedChip: string,
  options: ValidationOptions
): void {
  if (firmware.metadata.chip && firmware.metadata.chip !== detectedChip && !options.forceFlash) {
    throw new ChipMismatchError(`${firmware.metadata.chip} firmware on ${detectedChip}`);
  }

  if (firmware.metadata.target && detectedChip === 'UNKNOWN' && !options.forceFlash) {
    throw new TargetMismatchError('Target could not be validated against unknown detected chip');
  }
}
