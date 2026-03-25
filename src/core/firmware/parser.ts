import JSZip from 'jszip';
import { parseManifest, inferMetadataFromFilename } from './manifest';
import type { FirmwarePackage, FirmwareSegment } from './types';

async function digestHex(algorithm: 'SHA-256' | 'MD5', data: Uint8Array): Promise<string> {
  try {
    const hash = await crypto.subtle.digest(algorithm, Uint8Array.from(data));
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return 'unsupported';
  }
}

async function createSegment(name: string, address: number, data: Uint8Array): Promise<FirmwareSegment> {
  const [sha256, md5] = await Promise.all([digestHex('SHA-256', data), digestHex('MD5', data)]);
  return { name, address, data, sha256, md5 };
}

export async function parseLocalFirmware(file: File, sidecarManifest?: string): Promise<FirmwarePackage> {
  const name = file.name;
  if (name.endsWith('.zip')) {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const manifestFile = zip.file('manifest.json');
    const manifestRaw = manifestFile ? await manifestFile.async('string') : sidecarManifest;
    if (!manifestRaw) throw new Error('Zip firmware package requires manifest.json or sidecar manifest');
    const manifest = parseManifest(manifestRaw);
    const segments: FirmwareSegment[] = [];
    for (const seg of manifest.segments) {
      const blob = zip.file(seg.file);
      if (!blob) throw new Error(`Missing firmware segment ${seg.file}`);
      const data = new Uint8Array(await blob.async('uint8array'));
      segments.push(await createSegment(seg.file, seg.address, data));
    }
    return { sourceName: name, metadata: { target: manifest.target, chip: manifest.chip, board: manifest.board, version: manifest.version }, segments };
  }

  const raw = new Uint8Array(await file.arrayBuffer());
  const metadata = inferMetadataFromFilename(name);
  return {
    sourceName: name,
    metadata,
    segments: [await createSegment(name, 0x0000, raw)]
  };
}
