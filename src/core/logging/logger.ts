export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  ts: string;
  level: LogLevel;
  phase?: string;
  source: string;
  message: string;
  context?: Record<string, unknown>;
}

export interface Logger {
  log(entry: Omit<LogEntry, 'ts'>): void;
}

export class MemoryLogger implements Logger {
  public readonly entries: LogEntry[] = [];

  log(entry: Omit<LogEntry, 'ts'>): void {
    this.entries.push({ ...entry, ts: new Date().toISOString() });
  }
}
