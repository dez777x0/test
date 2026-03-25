import type { ITransport } from './types';

export interface TransportDiagnostic {
  name: string;
  available: boolean;
  wired: boolean;
  platform: string;
  message: string;
}

export function buildTransportDiagnostics(transports: ITransport[]): TransportDiagnostic[] {
  return transports.map((transport) => {
    const cap = transport.capabilities();
    const message = cap.available
      ? cap.wired
        ? 'Wired transport available'
        : 'Wireless transport available'
      : cap.reason ?? 'Transport unavailable';

    return {
      name: transport.name,
      available: cap.available,
      wired: cap.wired,
      platform: cap.platform,
      message
    };
  });
}

export function platformHint(diags: TransportDiagnostic[]): string {
  const ios = diags.find((diag) => diag.platform === 'ios');
  if (ios) return 'iOS browser: wired USB serial is unavailable; use OTA/Wi-Fi or native wrapper bridge.';

  const wired = diags.find((diag) => diag.wired && diag.available);
  if (wired) return `Wired flashing available via ${wired.name}.`;

  return 'No wired transport detected; use OTA/Wi-Fi or native bridge.';
}
