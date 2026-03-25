import { describe, expect, it } from 'vitest';
import { validateFirmwareAgainstChip } from '../core/flash/validation';
import type { FirmwarePackage } from '../core/firmware/types';
import { ChipMismatchError } from '../core/errors/errors';

const firmware: FirmwarePackage = {
  sourceName: 'fw.bin',
  metadata: { chip: 'ESP32' },
  segments: []
};

describe('firmware target validation', () => {
  it('blocks mismatch when force disabled', () => {
    expect(() => validateFirmwareAgainstChip(firmware, 'ESP32-C3', { forceFlash: false })).toThrow(ChipMismatchError);
  });

  it('allows mismatch when force enabled', () => {
    expect(() => validateFirmwareAgainstChip(firmware, 'ESP32-C3', { forceFlash: true })).not.toThrow();
  });
});
