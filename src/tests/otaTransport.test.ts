import { describe, expect, it } from 'vitest';
import { MemoryLogger } from '../core/logging/logger';
import { OtaHttpTransport, type OtaUploader } from '../core/transports/otaHttpTransport';

describe('OtaHttpTransport hardening', () => {
  it('probes endpoint and uploads with progress callback', async () => {
    const logger = new MemoryLogger();
    globalThis.fetch = (async () => new Response('ok', { status: 200 })) as typeof fetch;
    const progress: number[] = [];
    const uploader: OtaUploader = {
      upload: async (_url, _file, onProgress) => {
        onProgress?.(25);
        onProgress?.(100);
      }
    };

    const transport = new OtaHttpTransport(logger, 'http://10.0.0.1', undefined, uploader);
    await transport.probeEndpoint();
    await transport.uploadFirmware(new Blob([new Uint8Array([1])]), (value) => progress.push(value));

    expect(progress).toEqual([25, 100]);
  });
});
