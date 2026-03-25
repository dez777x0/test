import { FirmwareManifestInvalidError } from '../errors/errors';
import type { ChipTarget, FirmwareMetadata } from './types';

export interface ManifestSegment {
  file: string;
  address: number;
}

export interface FirmwareManifest {
  target?: string;
  board?: string;
  version?: string;
  chip?: ChipTarget;
  segments: ManifestSegment[];
}

export function parseManifest(raw: string): FirmwareManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new FirmwareManifestInvalidError('Manifest is not valid JSON');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new FirmwareManifestInvalidError('Manifest must be an object');
  }

  const candidate = parsed as Partial<FirmwareManifest>;
  if (!Array.isArray(candidate.segments) || candidate.segments.length === 0) {
    throw new FirmwareManifestInvalidError('Manifest requires non-empty segments array');
  }

  for (const item of candidate.segments) {
    if (typeof item.file !== 'string' || typeof item.address !== 'number') {
      throw new FirmwareManifestInvalidError('Each segment requires file:string and address:number');
    }
  }

  return {
    target: candidate.target,
    board: candidate.board,
    version: candidate.version,
    chip: candidate.chip,
    segments: candidate.segments
  };
}

export function inferMetadataFromFilename(filename: string): FirmwareMetadata {
  const lower = filename.toLowerCase();
  const metadata: FirmwareMetadata = {};
  const chips = ['esp32-s3', 'esp32-c3', 'esp32', 'esp8285', 'esp8266'] as const;

  const chip = chips.find((entry) => lower.includes(entry));
  if (chip) metadata.chip = chip.toUpperCase() as ChipTarget;

  const versionMatch = filename.match(/(v\d+\.\d+(?:\.\d+)?)/i);
  if (versionMatch) metadata.version = versionMatch[1];

  const targetMatch = filename.match(/([A-Za-z0-9_-]+)_(?:esp|firmware)/i);
  if (targetMatch) metadata.target = targetMatch[1];

  return metadata;
}
