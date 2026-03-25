import { FlasherError } from '../core/errors/errors';

const FRIENDLY: Record<string, string> = {
  CHIP_MISMATCH: 'Firmware chip does not match connected device. Disable force flash only if you are certain.',
  TARGET_MISMATCH: 'Firmware target could not be validated for this device. Check manifest/target selection.',
  TRANSPORT_UNAVAILABLE: 'Selected transport is unavailable on this platform/browser. Use OTA or native bridge fallback.',
  OTA_UPLOAD_FAILED: 'OTA upload failed. Verify host/IP, device update mode, and network reachability.',
  VERIFICATION_FAILED: 'Flash verification failed. Retry with erase enabled and check firmware package integrity.'
};

export function toUserMessage(error: unknown): string {
  if (error instanceof FlasherError) {
    return FRIENDLY[error.code] ?? error.message;
  }
  return 'Unexpected error occurred. Check logs and retry.';
}
