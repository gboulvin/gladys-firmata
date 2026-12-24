# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-09

### Added

- Firmata integration over TCP (StandardFirmataEthernet / StandardFirmataWiFi boards): a board device with switches, PWM outputs, digital inputs and analog inputs, with automatic reconnection.
- Scene triggers `input_changed` and `board_connection_changed`, scene actions `set_output`, `set_pwm` and `reconnect_board`, the `board_status` dashboard widget and a "Test the connection" button.
- Manifest texts and documentation in English, French, German and Spanish; real catalog descriptions.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demo devices, weather provider and demo scene/widget entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-firmata/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-firmata/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-firmata/releases/tag/v1.1.0
