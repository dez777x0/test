import type { FirmwarePackage } from '../core/firmware/types';
import type { LogEntry } from '../core/logging/logger';
import type { TransportDiagnostic } from '../core/transports/diagnostics';
import { scrubSessionBundle } from './sessionScrub';

export interface SessionBundleMeta {
  firmware?: Pick<FirmwarePackage, 'sourceName' | 'metadata'>;
  diagnostics?: TransportDiagnostic[];
  selectedTransport?: string;
}

export interface SessionBundle {
  createdAt: string;
  phaseTimeline: Array<{ phase: string; ts: string; percent?: number }>;
  reconnectTelemetry: Array<{ label: string; attempt: number; waitMs: number; transport: string; ts: string }>;
  firmwareSnapshot?: Pick<FirmwarePackage, 'sourceName' | 'metadata'>;
  transportSnapshot?: {
    selectedTransport?: string;
    diagnostics?: TransportDiagnostic[];
  };
  serialTrace: Array<{ direction: string; bytes: number; hex: string; ts: string }>;
  logs: LogEntry[];
}

export interface SessionBundleOptions {
  scrubSensitive?: boolean;
}

export function buildSessionBundle(
  entries: LogEntry[],
  meta: SessionBundleMeta = {},
  options: SessionBundleOptions = {}
): SessionBundle {
  const phaseTimeline = entries
    .filter((entry) => entry.source === 'flash' && entry.phase)
    .map((entry) => ({
      phase: entry.phase ?? 'unknown',
      ts: entry.ts,
      percent: typeof entry.context?.percent === 'number' ? Number(entry.context.percent) : undefined
    }));

  const reconnectTelemetry = entries
    .filter((entry) => entry.source === 'cli' && typeof entry.context?.attempt === 'number')
    .map((entry) => ({
      label: String(entry.message),
      attempt: Number(entry.context?.attempt),
      waitMs: Number(entry.context?.waitMs ?? 0),
      transport: String(entry.context?.transport ?? 'unknown'),
      ts: entry.ts
    }));


  const serialTrace = entries
    .filter((entry) => entry.source === 'serial-trace')
    .map((entry) => ({
      direction: entry.message,
      bytes: Number(entry.context?.bytes ?? 0),
      hex: String(entry.context?.hex ?? ''),
      ts: entry.ts
    }));

  const bundle: SessionBundle = {
    createdAt: new Date().toISOString(),
    phaseTimeline,
    reconnectTelemetry,
    firmwareSnapshot: meta.firmware,
    transportSnapshot: {
      selectedTransport: meta.selectedTransport,
      diagnostics: meta.diagnostics
    },
    serialTrace,
    logs: entries
  };

  if (options.scrubSensitive) {
    return scrubSessionBundle(bundle);
  }

  return bundle;
}
