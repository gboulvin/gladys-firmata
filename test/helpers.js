// Test doubles: a fake board socket (no network) and a flush helper.

import { EventEmitter } from 'node:events';

export const flush = () => new Promise((resolve) => setImmediate(resolve));

/** Bytes of the firmware report a board answers to the query. */
export function firmwareReport(name = 'Fi', major = 2, minor = 5) {
  const bytes = [0xf0, 0x79, major, minor];
  for (const char of name) {
    bytes.push(char.charCodeAt(0) & 0x7f, 0);
  }
  bytes.push(0xf7);
  return Buffer.from(bytes);
}

export class FakeSocket extends EventEmitter {
  constructor({ answer = true } = {}) {
    super();
    this.written = [];
    this.destroyed = false;
    // A board answers the firmware query as soon as it gets it.
    this.answer = answer;
    setImmediate(() => this.emit('connect'));
  }

  write(buffer) {
    const bytes = [...buffer];
    this.written.push(bytes);
    if (this.answer && bytes[0] === 0xf0 && bytes[1] === 0x79) {
      setImmediate(() => this.emit('data', firmwareReport()));
    }
  }

  destroy() {
    if (!this.destroyed) {
      this.destroyed = true;
      setImmediate(() => this.emit('close'));
    }
  }

  /** Every message written, flattened. */
  get bytes() {
    return this.written.flat();
  }
}

/** A `net.connect` look-alike that records its sockets. */
export function fakeConnect(options) {
  const sockets = [];
  const connect = () => {
    const socket = new FakeSocket(options);
    sockets.push(socket);
    return socket;
  };
  connect.sockets = sockets;
  return connect;
}
