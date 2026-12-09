# Firmata

Control Arduino boards running Firmata from Gladys: switches, PWM outputs, digital inputs and analog inputs. Everything stays on your local network.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Firmata** and click **Install**.
3. Wait for the container to start: the integration appears in the list.

## Preparing the board

The integration talks Firmata over **TCP** (default port 3030). Flash the `StandardFirmataEthernet` or `StandardFirmataWiFi` example of the [Firmata library](https://github.com/firmata/arduino) on the board. A board plugged in USB cannot be reached directly (the integration runs in a sandbox without access to serial ports): expose it on the network with a serial-to-TCP bridge such as `ser2net` or `socat`. A board accepts one connection at a time, so close other Firmata clients first.

## Configuration

Open the **Configuration** tab and fill in:

- **Board address** and **TCP port**;
- **Switches**: digital pins driven on/off (e.g. `13, 7`);
- **PWM outputs**: PWM-capable pins, driven as a 0-100 % level;
- **Digital inputs**: pins to watch (buttons, contacts), with an optional internal pull-up;
- **Analog inputs**: channel numbers (`0` for A0), read from 0 to 1023.

A pin listed in several lists keeps its first role (switch, then PWM, then input). Use **Test the connection** to check the board answers. Save, then add the pins from the **Discovery** tab: they form a single device, "Firmata board", with one feature per pin. Only one board per installation is supported.

## Usage

Switches and PWM outputs can be controlled from dashboards and scenes. Inputs update in real time; an analog reading is sent when it moves by more than 2 points (at most once a second, and at least once a minute while it changes). If the board drops, the integration retries every 5 to 60 seconds and re-applies the pins.

## Scenes and dashboards

- **Triggers**: _Digital input changed_ (filter by pin and new level; variables `pin` and `state`) and _Board connection changed_ (variable `state`: `connected` or `disconnected`).
- **Actions**: _Switch a digital output_, _Set a PWM level_ (0-100 %) and _Reconnect the board_; each returns `done`.
- **Widget** _Firmata board_: connection and firmware, live tiles of the first pins and a **Reconnect** button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-firmata/issues).
