export class FlasherError extends Error {
  constructor(message: string, public readonly code: string, public readonly details?: Record<string, unknown>) {
    super(message);
    this.name = new.target.name;
  }
}

export class PortBusyError extends FlasherError { constructor(message = 'Selected port is busy.') { super(message, 'PORT_BUSY'); } }
export class PermissionDeniedError extends FlasherError { constructor(message = 'Device permission denied.') { super(message, 'PERMISSION_DENIED'); } }
export class TransportUnavailableError extends FlasherError { constructor(message = 'Requested transport unavailable on this platform.') { super(message, 'TRANSPORT_UNAVAILABLE'); } }
export class CliPromptNotFoundError extends FlasherError { constructor(message = 'CLI prompt not found.') { super(message, 'CLI_PROMPT_NOT_FOUND'); } }
export class BetaflightConfigInvalidError extends FlasherError { constructor(message = 'Betaflight serial RX configuration invalid.') { super(message, 'BETAFLIGHT_CONFIG_INVALID'); } }
export class InavConfigInvalidError extends FlasherError { constructor(message = 'INAV serial configuration invalid.') { super(message, 'INAV_CONFIG_INVALID'); } }
export class RxUartNotFoundError extends FlasherError { constructor(message = 'RX UART not found from FC serial config.') { super(message, 'RX_UART_NOT_FOUND'); } }
export class BootloaderEntryFailedError extends FlasherError { constructor(message = 'Unable to enter bootloader.') { super(message, 'BOOTLOADER_ENTRY_FAILED'); } }
export class ChipMismatchError extends FlasherError { constructor(message = 'Connected chip does not match firmware target.') { super(message, 'CHIP_MISMATCH'); } }
export class TargetMismatchError extends FlasherError { constructor(message = 'Connected target does not match firmware target.') { super(message, 'TARGET_MISMATCH'); } }
export class FirmwareManifestInvalidError extends FlasherError { constructor(message = 'Firmware manifest invalid.') { super(message, 'FIRMWARE_MANIFEST_INVALID'); } }
export class OtaUploadFailedError extends FlasherError { constructor(message = 'OTA upload failed.') { super(message, 'OTA_UPLOAD_FAILED'); } }
export class VerificationFailedError extends FlasherError { constructor(message = 'Firmware verification failed.') { super(message, 'VERIFICATION_FAILED'); } }
export class DeviceDisconnectedError extends FlasherError { constructor(message = 'Device disconnected unexpectedly.') { super(message, 'DEVICE_DISCONNECTED'); } }
