# Честный GAP-анализ: текущий статус до GA

Дата обновления: 2026-03-23

## TL;DR
Проект **не готов к GA/release** как production-grade web flasher.

- Архитектурно: хорошая база (web-first, local-file-first, модульные транспорты, typed core).
- Реальная эксплуатационная готовность: ограничена главным образом WebSerial-путём и mocked/симулированными сценариями.
- Критические блокеры релиза: **реальный WebUSB/native bridge backend**, **HIL-регрессии на железе**, **формальный signed QA checklist**.

---

## 1) Что реально закрыто

### Core / архитектура
- UI-agnostic flash engine + фазная модель прогресса.
- Typed transport abstraction (WebSerial/WebUSB/OTA/NativeBridge/Mock).
- Typed error model и structured logging.
- Local-file-first workflow, worker для парсинга прошивки, diagnostics export.

### Безопасность/UX
- Блокировка chip/target mismatch + force-flash через danger-подтверждение.
- Expert-mode параметры (baud/reset/chunk/verify/erase/ESP options).
- Runtime diagnostics по доступности transport.
- Export logs + diagnostics bundle.
- Добавлены privacy safeguards для diagnostics:
  - first-export consent,
  - toggle scrub sensitive data,
  - базовый scrub host/ip/label-like полей.

### OTA
- Конфигурируемый OTA host.
- Probe endpoint.
- Upload progress.
- Actionable error messaging в UI.

---

## 2) Что НЕ закрыто (реальные release blockers)

## A. WebUSB/native bridge не готовы как production flashing backend (КРИТИЧНО)
**Сейчас:** production wired-path фактически завязан на WebSerial; WebUSB/NativeBridge остаются неполными для реальной массовой эксплуатации.

**Риск:** заявленная cross-platform wired история не подтверждена реальными backend-реализациями на уровне WebSerial parity.

**Нужно для закрытия:**
1. Реализовать полноценный flashing backend для WebUSB.
2. Зафиксировать stable bridge contract + reference adapters для Android/iOS wrapper.
3. Добавить protocol-level тесты parity между backend-реализациями.

## B. HIL/device-lab регрессии отсутствуют (КРИТИЧНО)
**Сейчас:** тесты в основном unit/integration на mock/transcript.

**Риск:** высокая вероятность field-failures на реальном железе (USB stack quirks, boot timing, CLI variance).

**Нужно для закрытия:**
1. Минимальная HIL-матрица: ESP8266/ESP32-C3/ESP32-S3 + BF/INAV passthrough paths.
2. Набор regression transcripts с реальных полевых логов.
3. Отчёт pass/fail по браузерам/OS и device classes.

## C. Release governance/QA checklist не формализован (КРИТИЧНО)
**Сейчас:** нет signed release checklist и gate-критериев.

**Риск:** релиз без повторяемого контроля качества/безопасности.

**Нужно для закрытия:**
1. Signed QA checklist (owner + дата + build hash).
2. Exit criteria для major flows (direct UART, BF, INAV, OTA).
3. Процедура rollback/hotfix и incident шаблон.

---

## 3) Высокий приоритет (не блокер GA сам по себе, но желателен до широкого rollout)

### D. Passthrough hardening до device-lab уровня
- Нужна дополнительная стабилизация edge-cases prompt recovery/reconnect.
- Нужны более широкие transcript fixtures (BF/INAV версии, CLI noise/ANSI edge-cases).

### E. OTA reliability next step
- Chunked/resumable retry.
- Capability fingerprinting endpoint-а.
- Более строгая типизация OTA failure taxonomy.

### F. Diagnostics privacy maturity
- Текущий scrub intentionally простой и может быть либо слишком агрессивным, либо недостаточным для некоторых окружений.
- Нужен расширяемый policy (словарь/правила по доменам команды) + локализация consent-текста.

---

## 4) Честная оценка готовности на 2026-03-23

- Архитектура и кодовая база: **80%**
- UX/operator safety: **70%**
- Реальная device reliability: **45–55%**
- Готовность к GA/release: **не готово**

---

## 5) Рекомендуемый план до “можно выпускать”

### Must-have (до GA)
1. WebUSB/native bridge production backend parity.
2. HIL regression matrix + documented pass.
3. Signed QA checklist + release gate.

### Should-have (сразу после GA или до wider rollout)
1. OTA resumable/chunk retry.
2. Passthrough transcript corpus expansion.
3. Diagnostics scrub policy расширяемого уровня + локализация.

---

## 6) Честный вывод

Состояние проекта заметно лучше MVP и уже подходит для controlled beta/engineering preview,
но **ещё не соответствует критериям production GA** из-за незакрытых аппаратных и процессных блокеров.
