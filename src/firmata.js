// -----------------------------------------------------------------------------
// Minimal Firmata client over TCP (StandardFirmataEthernet / StandardFirmataWiFi
// boards, default port 3030).
//
// Why TCP only: the integration runs in a sandboxed container with no access to
// the host's serial ports, and the SDK is the only runtime dependency. A board
// plugged in USB can be exposed on the network with a serial-to-TCP bridge
// (ser2net, socat).
//
// Protocol reference: https://github.com/firmata/protocol
// -----------------------------------------------------------------------------

import { EventEmitter } from 'node:events';
import net from 'node:net';

export const PIN_MODE = { INPUT: 0, OUTPUT: 1, ANALOG: 2, PWM: 3, PULLUP: 11 };

const START_SYSEX = 0xf0;
const END_SYSEX = 0xf7;
const REPORT_VERSION = 0xf9;
const SET_PIN_MODE = 0xf4;
const SET_DIGITAL_PIN_VALUE = 0xf5;
const ANALOG_MESSAGE = 0xe0;
const REPORT_ANALOG = 0xc0;
const REPORT_DIGITAL = 0xd0;
const REPORT_FIRMWARE = 0x79;
const SAMPLING_INTERVAL = 0x7a;
const EXTENDED_ANALOG = 0x6f;

export const DEFAULT_PORT = 3030;
export const CONNECT_TIMEOUT_MS = 10_000;

// Bytes of a value split in two 7-bit halves (a Firmata data byte keeps bit 7 clear).
const split14 = (value) => [value & 0x7f, (value >> 7) & 0x7f];

/**
 * Incremental decoder of the board's byte stream. Calls `onMessage` with
 * `{ type: 'digital', port, mask }`, `{ type: 'analog', channel, value }`,
 * `{ type: 'version', major, minor }` or
 * `{ type: 'firmware', major, minor, name }`. Anything else is ignored.
 */
export function createParser(onMessage) {
  let command = null;
  let data = [];
  let sysex = null;

  function finishCommand() {
    if (command >= 0xe0 && command <= 0xef) {
      onMessage({ type: 'analog', channel: command & 0x0f, value: data[0] | (data[1] << 7) });
    } else if (command >= 0x90 && command <= 0x9f) {
      onMessage({ type: 'digital', port: command & 0x0f, mask: data[0] | (data[1] << 7) });
    } else if (command === REPORT_VERSION) {
      onMessage({ type: 'version', major: data[0], minor: data[1] });
    }
    data = [];
  }

  function finishSysex() {
    if (sysex[0] === REPORT_FIRMWARE && sysex.length >= 3) {
      let name = '';
      for (let i = 3; i + 1 < sysex.length; i += 2) {
        name += String.fromCharCode(sysex[i] | (sysex[i + 1] << 7));
      }
      onMessage({ type: 'firmware', major: sysex[1], minor: sysex[2], name });
    }
    sysex = null;
  }

  return function feed(chunk) {
    for (const byte of chunk) {
      if (sysex) {
        if (byte === END_SYSEX) {
          finishSysex();
        } else if (byte < 0x80) {
          sysex.push(byte);
        } else {
          // A command byte inside a sysex: the message is broken, resync.
          sysex = null;
          command = null;
        }
      } else if (byte === START_SYSEX) {
        sysex = [];
      } else if (byte >= 0x80) {
        // Channel commands (0x80-0xEF) keep their channel in the low nibble.
        command = byte;
        data = [];
      } else if (command !== null) {
        data.push(byte);
        const needed = command === REPORT_VERSION ? 2 : command >= 0xc0 && command <= 0xdf ? 1 : 2;
        if (data.length === needed) {
          finishCommand();
        }
      }
    }
  };
}

/**
 * A connection to one board. Events: `ready` (firmware reported), `digital`
 * (`{ port, mask }`), `analog` (`{ channel, value }`), `close`, `error`.
 */
export class FirmataClient extends EventEmitter {
  constructor({
    host,
    port = DEFAULT_PORT,
    connect = net.connect,
    timeoutMs = CONNECT_TIMEOUT_MS,
  }) {
    super();
    this.host = host;
    this.port = port;
    this.connectFn = connect;
    this.timeoutMs = timeoutMs;
    this.socket = null;
    this.firmware = null;
    this.closed = false;
  }

  /** Open the socket and resolve with `{ name, major, minor }` once the board answers. */
  connect() {
    return new Promise((resolve, reject) => {
      let settled = false;
      const settle = (fn, value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          fn(value);
        }
      };
      const timer = setTimeout(() => {
        settle(reject, new Error(`No answer from ${this.host}:${this.port}`));
        this.close();
      }, this.timeoutMs);

      const feed = createParser((message) => {
        if (message.type === 'firmware') {
          this.firmware = { name: message.name, major: message.major, minor: message.minor };
          settle(resolve, this.firmware);
          this.emit('ready', this.firmware);
        } else if (message.type === 'digital' || message.type === 'analog') {
          this.emit(message.type, message);
        }
      });

      const socket = this.connectFn({ host: this.host, port: this.port });
      this.socket = socket;
      socket.on('connect', () => this.send([START_SYSEX, REPORT_FIRMWARE, END_SYSEX]));
      socket.on('data', feed);
      socket.on('error', (err) => {
        settle(reject, err);
        if (!this.closed) {
          this.emit('error', err);
        }
      });
      socket.on('close', () => {
        settle(reject, new Error(`Connection to ${this.host}:${this.port} closed`));
        const wasClosed = this.closed;
        this.closed = true;
        if (!wasClosed) {
          this.emit('close');
        }
      });
    });
  }

  send(bytes) {
    if (this.socket && !this.closed) {
      this.socket.write(Buffer.from(bytes));
    }
  }

  close() {
    this.closed = true;
    this.socket?.destroy();
  }

  setPinMode(pin, mode) {
    this.send([SET_PIN_MODE, pin, mode]);
  }

  digitalWrite(pin, value) {
    this.send([SET_DIGITAL_PIN_VALUE, pin, value ? 1 : 0]);
  }

  /** PWM duty 0-255 (8 bits, the Arduino analogWrite range). */
  analogWrite(pin, value) {
    const [lsb, msb] = split14(value);
    if (pin < 16) {
      this.send([ANALOG_MESSAGE | pin, lsb, msb]);
    } else {
      this.send([START_SYSEX, EXTENDED_ANALOG, pin, lsb, msb, END_SYSEX]);
    }
  }

  reportAnalog(channel, enable = true) {
    this.send([REPORT_ANALOG | channel, enable ? 1 : 0]);
  }

  reportDigital(port, enable = true) {
    this.send([REPORT_DIGITAL | port, enable ? 1 : 0]);
  }

  setSamplingInterval(ms) {
    const [lsb, msb] = split14(ms);
    this.send([START_SYSEX, SAMPLING_INTERVAL, lsb, msb, END_SYSEX]);
  }
}
