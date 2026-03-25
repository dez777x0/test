export type ChipTarget = 'ESP8266' | 'ESP8285' | 'ESP32' | 'ESP32-C3' | 'ESP32-S3' | 'UNKNOWN';

export interface FirmwareSegment {
  name: string;
  address: number;
  data: Uint8Array;
  sha256: string;
  md5: string;
}

export interface FirmwareMetadata {
  target?: string;
  chip?: ChipTarget;
  board?: string;
  version?: string;
}

export interface FirmwarePackage {
  sourceName: string;
  metadata: FirmwareMetadata;
  segments: FirmwareSegment[];
}
