import { InavConfigInvalidError, RxUartNotFoundError } from '../errors/errors';
import { sendElrsBootloaderInit } from '../bootloader/elrsInit';
import type { Logger } from '../logging/logger';
import type { ITransport } from '../transports/types';
import { readCliUntilPrompt, withPortRecovery, withRetry } from './cliSession';

export function parseInavTranscript(transcript: string): { version: string } {
  if (!/INAV/i.test(transcript)) throw new InavConfigInvalidError('INAV banner not found');
  const version = transcript.match(/INAV\/(\S+)/i)?.[1] ?? 'unknown';
  return { version };
}

export function detectInavRxUart(serialOutput: string): number {
  const lines = serialOutput.split('\n');
  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    if (parts[0] !== 'serial' || parts.length < 6) continue;
    const uartId = Number(parts[1]);
    const functionMask = Number(parts[5]);
    if (!Number.isNaN(uartId) && !Number.isNaN(functionMask) && (functionMask & 64) === 64) return uartId;
  }
  throw new RxUartNotFoundError('INAV RX_SERIAL UART not found');
}

export async function enterInavPassthrough(transport: ITransport, logger: Logger, baud = 420000): Promise<void> {
  await withRetry(async () => {
    await transport.write('#');
    await readCliUntilPrompt(transport, logger, { maxChunks: 3 });
  }, logger, 'inav cli prompt');

  await transport.write('version\nserial\n');
  const dump = await readCliUntilPrompt(transport, logger, { maxChunks: 6 });
  if (!/INAV/i.test(dump)) throw new InavConfigInvalidError('INAV banner missing from CLI output');
  parseInavTranscript(dump);
  const uart = detectInavRxUart(dump);

  await withRetry(async () => {
    await withPortRecovery(async () => {
      await transport.write(`serialpassthrough ${uart} ${baud} rxtx\n`);
      await sendElrsBootloaderInit(transport, logger, 'CRSF');
    }, transport, logger, 'inav passthrough->bootloader');
  }, logger, 'inav serialpassthrough');
}
