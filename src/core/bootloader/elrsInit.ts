import { BootloaderEntryFailedError } from '../errors/errors';
import type { Logger } from '../logging/logger';
import type { ITransport } from '../transports/types';

const CRSF_BOOT_SEQ = new Uint8Array([0xc8, 0x08, 0x32, 0x62, 0x6f, 0x6f, 0x74, 0x00]);
const GHST_BOOT_SEQ = new Uint8Array([0x89, 0x04, 0x62, 0x6c, 0x00, 0x00]);

export type RxProtocol = 'CRSF' | 'GHST';

export async function sendElrsBootloaderInit(
  transport: ITransport,
  logger: Logger,
  protocol: RxProtocol,
  timeoutMs = 800
): Promise<void> {
  const frame = protocol === 'GHST' ? GHST_BOOT_SEQ : CRSF_BOOT_SEQ;
  await transport.write(frame);
  logger.log({ level: 'info', source: 'bootloader', message: `ELRS init sent (${protocol})` });
  const response = await transport.readLine(['OK', 'BOOT', '#', '>'], timeoutMs);
  if (!response) {
    throw new BootloaderEntryFailedError(`No ELRS boot response for ${protocol}`);
  }
}
