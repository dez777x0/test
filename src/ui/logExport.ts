import type { LogEntry } from '../core/logging/logger';

export function logsToText(entries: LogEntry[]): string {
  return entries.map((entry) => `[${entry.ts}] ${entry.level.toUpperCase()} ${entry.source}: ${entry.message}`).join('\n');
}

export function logsToJson(entries: LogEntry[]): string {
  return JSON.stringify(entries, null, 2);
}

export function downloadText(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(href);
}
