import { describe, expect, it } from 'vitest';
import { inferMetadataFromFilename, parseManifest } from '../core/firmware/manifest';

describe('manifest parsing', () => {
  it('parses valid manifest', () => {
    const manifest = parseManifest('{"chip":"ESP32","segments":[{"file":"a.bin","address":4096}]}');
    expect(manifest.chip).toBe('ESP32');
    expect(manifest.segments[0].address).toBe(4096);
  });

  it('infers filename metadata', () => {
    const metadata = inferMetadataFromFilename('mytarget_esp32-v3.4.1_firmware.bin');
    expect(metadata.chip).toBe('ESP32');
    expect(metadata.version).toBe('v3.4.1');
  });
});
