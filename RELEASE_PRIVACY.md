# Release Privacy & Trace Capture Policy

## Serial trace capture

- Serial trace capture is **enabled by default** for development diagnostics.
- Users can disable it in the UI via **"Capture serial traces in diagnostics"**.
- Runtime key: `localStorage.captureSerialTrace` (`"true"` or `"false"`).

## Redaction

- Trace payloads are exported as redacted hex previews.
- By default, only the first 64 bytes are retained; remaining bytes are represented as redacted count.

## Support bundle handling

- Diagnostic bundles may contain firmware metadata, transport diagnostics, reconnect telemetry, and redacted serial traces.
- Before sharing externally, operators should review bundle content for environment-specific identifiers.

## Diagnostics export safeguards

- Diagnostics export now supports one-click sensitive-data scrubbing from UI.
- Scrub pass redacts hostnames/IPs/URL-host fragments and user-provided label-like fields (`host`, `name`, `device`, `label` keys).
- First diagnostics export now requires explicit consent in UI, with optional "remember on this device" toggle.

## Remaining TODO before GA

- Expand scrub dictionary for board/team specific naming conventions.
- Add regionalized/localized consent copy.
