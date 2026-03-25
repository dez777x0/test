import type { Logger } from '../logging/logger';
import type { ITransport } from './types';
import { NativeBridgeTransport } from './nativeBridgeTransport';
import { OtaHttpTransport } from './otaHttpTransport';
import { WebSerialTransport } from './webSerialTransport';
import { WebUSBTransport } from './webUsbTransport';

export type TransportBadge = 'Direct UART' | 'Betaflight passthrough' | 'INAV passthrough' | 'OTA / Wi-Fi' | 'Native bridge';

export function buildTransports(logger: Logger): ITransport[] {
  return [
    new WebSerialTransport(logger),
    new WebUSBTransport(logger),
    new NativeBridgeTransport(logger),
    new OtaHttpTransport(logger)
  ];
}

export function bestAvailableTransport(transports: ITransport[]): ITransport {
  const available = transports.find((transport) => transport.capabilities().available);
  return available ?? transports[transports.length - 1];
}
