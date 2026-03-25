import type { Logger } from '../logging/logger';

export interface TransportCapabilities {
  available: boolean;
  reason?: string;
  wired: boolean;
  platform: 'windows' | 'android' | 'ios' | 'unknown';
}

export interface TransportContext {
  logger: Logger;
}

export interface ITransport {
  readonly name: string;
  capabilities(): TransportCapabilities;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  read(length?: number, timeoutMs?: number): Promise<Uint8Array>;
  write(data: Uint8Array | string): Promise<void>;
  readLine(delimiters?: string[], timeoutMs?: number): Promise<string>;
  setDTR(value: boolean): Promise<void>;
  setRTS(value: boolean): Promise<void>;
}

export function detectPlatform(ua: string): TransportCapabilities['platform'] {
  const lower = ua.toLowerCase();
  if (/(iphone|ipad|ipod)/.test(lower)) return 'ios';
  if (/android/.test(lower)) return 'android';
  if (/windows/.test(lower)) return 'windows';
  return 'unknown';
}
