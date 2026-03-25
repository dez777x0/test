import { parseLocalFirmware } from '../core/firmware/parser';

self.onmessage = async (event: MessageEvent<{ file: File; sidecarManifest?: string }>) => {
  try {
    const parsed = await parseLocalFirmware(event.data.file, event.data.sidecarManifest);
    (self as any).postMessage({ ok: true, parsed });
  } catch (error) {
    (self as any).postMessage({ ok: false, error: String(error) });
  }
};
