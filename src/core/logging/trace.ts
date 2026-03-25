export interface TraceOptions {
  maxBytes: number;
}

const DEFAULT_TRACE: TraceOptions = {
  maxBytes: 64
};

export function shouldCaptureTrace(storageValue?: string | null): boolean {
  if (storageValue === 'false') return false;
  return true;
}

export function toRedactedHex(data: Uint8Array, options: Partial<TraceOptions> = {}): string {
  const cfg = { ...DEFAULT_TRACE, ...options };
  const shown = data.slice(0, cfg.maxBytes);
  const hex = Array.from(shown).map((b) => b.toString(16).padStart(2, '0')).join(' ');
  if (data.length <= cfg.maxBytes) return hex;
  return `${hex} …(+${data.length - cfg.maxBytes} bytes redacted)`;
}
